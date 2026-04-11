/* eslint-disable no-unused-vars */
/*disable ESLint for this file as it is a simple Express server and may not follow all best practices*/
/* eslint-disable no-undef */

require("dotenv").config();

const admin = require("firebase-admin");
const express = require("express");
const axios = require("axios");
const cors = require("cors");

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
    credential: admin.credential.cert({
        projectId: serviceAccount.project_id,
        clientEmail: serviceAccount.client_email,
        privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
    }),
});

const db = admin.firestore();

const app = express();

app.use(cors());
app.use(express.json());

function formatPhone(phone) {
    let cleaned = String(phone).replace(/\D/g, "");

    if (cleaned.startsWith("0")) {
        cleaned = "254" + cleaned.substring(1);
    } else if (cleaned.startsWith("7") || cleaned.startsWith("1")) {
        cleaned = "254" + cleaned;
    }

    return cleaned;
}

function getTimestamp() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");

    return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

app.get("/", (req, res) => {
    res.send("Render backend is running");
});

app.get("/healthz", (req, res) => {
    res.status(200).json({ ok: true, service: "zidiflowke-backend" });
});

app.post("/auth/check-user", async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ error: "Email is required." });
        }

        const userRecord = await admin.auth().getUserByEmail(email);

        return res.status(200).json({
            exists: true,
            email: userRecord.email,
        });
    } catch (error) {
        if (error.code === "auth/user-not-found") {
            return res.status(200).json({ exists: false });
        }

        return res.status(500).json({
            error: "Failed to check user.",
            details: error.message,
        });
    }
});

app.post("/auth/check-session", async (req, res) => {
    try {
        const { email, deviceSessionId } = req.body;

        if (!email) {
            return res.status(400).json({ error: "Email is required." });
        }

        const userRecord = await admin.auth().getUserByEmail(email);
        const userRef = db.collection("users").doc(userRecord.uid);
        const userSnap = await userRef.get();

        if (!userSnap.exists) {
            return res.status(200).json({
                exists: true,
                blocked: false,
                uid: userRecord.uid,
            });
        }

        const data = userSnap.data();
        const activeSession = data?.activeSession || null;

        if (activeSession && activeSession !== deviceSessionId) {
            return res.status(200).json({
                exists: true,
                blocked: true,
            });
        }

        return res.status(200).json({
            exists: true,
            blocked: false,
            uid: userRecord.uid,
        });
    } catch (error) {
        if (error.code === "auth/user-not-found") {
            return res.status(200).json({
                exists: false,
                blocked: false,
            });
        }

        return res.status(500).json({
            error: "Failed to check session.",
            details: error.message,
        });
    }
});

app.post("/stkpush", async (req, res) => {
    try {
        const { phone, amount, uid } = req.body;

        if (!phone || !amount || !uid) {
            return res.status(400).json({
                error: "Phone, amount, and uid are required."
            });
        }

        const formattedPhone = formatPhone(phone);
        const parsedAmount = Number(amount);

        if (!/^254\d{9}$/.test(formattedPhone)) {
            return res.status(400).json({ error: "Invalid phone number format." });
        }

        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({ error: "Amount must be greater than 0." });
        }

        const consumerKey = process.env.DARAJA_CONSUMER_KEY;
        const consumerSecret = process.env.DARAJA_CONSUMER_SECRET;
        const shortcode = process.env.DARAJA_SHORTCODE;
        const passkey = process.env.DARAJA_PASSKEY;
        const callbackUrl = process.env.DARAJA_CALLBACK_URL;

        if (!consumerKey || !consumerSecret || !shortcode || !passkey || !callbackUrl) {
            return res.status(500).json({ error: "Missing environment variables." });
        }

        const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");

        const tokenResponse = await axios.get(
            "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
            {
                headers: {
                    Authorization: `Basic ${auth}`,
                },
            }
        );

        const accessToken = tokenResponse.data.access_token;

        const timestamp = getTimestamp();
        const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");

        const stkPayload = {
            BusinessShortCode: shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: "CustomerPayBillOnline",
            Amount: parsedAmount,
            PartyA: formattedPhone,
            PartyB: shortcode,
            PhoneNumber: formattedPhone,
            CallBackURL: callbackUrl,
            AccountReference: "ZidiFlowKE",
            TransactionDesc: "Demo STK Push",
        };

        const stkResponse = await axios.post(
            "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
            stkPayload,
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            }
        );
        const checkoutRequestID = stkResponse.data.CheckoutRequestID;
        const merchantRequestID = stkResponse.data.MerchantRequestID;

        await db.collection("transactions").doc(checkoutRequestID).set({
            uid,
            //   userEmail,
            status: "Pending",
            amount: parsedAmount,
            phone: formattedPhone,
            mpesaCode: null,
            date: null,
            time: null,
        });

        return res.status(200).json({
            message: stkResponse.data.CustomerMessage || "STK push request submitted.",
            checkoutRequestID: stkResponse.data.CheckoutRequestID,
            merchantRequestID: stkResponse.data.MerchantRequestID,
            responseCode: stkResponse.data.ResponseCode,
            responseDescription: stkResponse.data.ResponseDescription,
            customerMessage: stkResponse.data.CustomerMessage,
            raw: stkResponse.data,
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to initiate STK push.",
            details: error.response?.data || error.message,
        });
    }
});

app.get("/callback", (req, res) => {
    res.send("Callback endpoint is live");
});

app.post("/callback", async (req, res) => {
    try {
        const callback = req.body.Body.stkCallback;

        console.log("FULL CALLBACK:", JSON.stringify(callback, null, 2));

        const checkoutRequestID = callback.CheckoutRequestID;
        const merchantRequestID = callback.MerchantRequestID;
        const resultCode = callback.ResultCode;
        const resultDesc = callback.ResultDesc;

        let updateData = {
            merchantRequestID,
            resultCode,
            resultDesc,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        if (resultCode === 0) {
            const metadata = callback.CallbackMetadata?.Item || [];

            const amount = metadata.find(i => i.Name === "Amount")?.Value ?? null;
            const mpesaCode = metadata.find(i => i.Name === "MpesaReceiptNumber")?.Value ?? null;
            const phone = metadata.find(i => i.Name === "PhoneNumber")?.Value ?? null;
            const transactionDate = metadata.find(i => i.Name === "TransactionDate")?.Value ?? null;

            // Convert Safaricom timestamp → readable date/time
            let date = null;
            let time = null;

            if (transactionDate) {
                const str = String(transactionDate);
                date = `${str.substring(0, 4)}-${str.substring(4, 6)}-${str.substring(6, 8)}`;
                time = `${str.substring(8, 10)}:${str.substring(10, 12)}:${str.substring(12, 14)}`;
            }

            await db.collection("transactions").doc(checkoutRequestID).set({
                status: "Complete",
                amount,
                phone,
                mpesaCode,
                date,
                time,
            }, { merge: true });

            console.log("✅ PAYMENT SUCCESS");
        }
        else {
            await db.collection("transactions").doc(checkoutRequestID).set({
                status: "Cancelled",
            }, { merge: true });

            console.log("❌ PAYMENT FAILED");
        }

        await db.collection("transactions").doc(checkoutRequestID).set(updateData, { merge: true });

        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    } catch (error) {
        console.log("Callback error:", error.message);
        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }
});

app.get("/status/:id", async (req, res) => {
    try {
        const doc = await db.collection("transactions").doc(req.params.id).get();

        if (!doc.exists) {
            return res.status(404).json({ error: "Transaction not found." });
        }

        return res.status(200).json(doc.data());
    } catch (error) {
        return res.status(500).json({
            error: "Failed to fetch transaction status.",
            details: error.message,
        });
    }
});

app.get("/test-firestore", async (req, res) => {
    try {
        await db.collection("test").doc("ping").set({
            message: "Firestore is working",
            time: new Date().toISOString(),
        });

        return res.json({ success: true, message: "Firestore write successful" });
    } catch (error) {
        console.error("Firestore test error:", error);
        return res.status(500).json({
            success: false,
            error: error.message,
            code: error.code || null,
        });
    }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});