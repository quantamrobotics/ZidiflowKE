
/* eslint-disable no-undef */

require("dotenv").config();

const crypto = require("crypto");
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

const mpesaSettingsCollection = db.collection("mpesaSettings");
const callbackUrl = process.env.DARAJA_CALLBACK_URL;
const encryptionSecret =
    process.env.MPESA_SETTINGS_ENCRYPTION_KEY ||
    process.env.SETTINGS_ENCRYPTION_KEY ||
    "";

const mpesaEndpoints = {
    production: {
        oauthUrl:
            "https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
        stkPushUrl: "https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
    },
    sandbox: {
        oauthUrl:
            "https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials",
        stkPushUrl:
            "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
    },
};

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

function getEncryptionKey() {
    if (!encryptionSecret) {
        throw new Error(
            "Missing MPESA_SETTINGS_ENCRYPTION_KEY or SETTINGS_ENCRYPTION_KEY.",
        );
    }

    return crypto.createHash("sha256").update(encryptionSecret).digest();
}

function encryptSecret(value) {
    const iv = crypto.randomBytes(12);
    const key = getEncryptionKey();
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
        cipher.update(String(value), "utf8"),
        cipher.final(),
    ]);
    const tag = cipher.getAuthTag();

    return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString(
        "base64",
    )}`;
}

function decryptSecret(payload) {
    const [ivBase64, tagBase64, encryptedBase64] = String(payload || "").split(":");

    if (!ivBase64 || !tagBase64 || !encryptedBase64) {
        throw new Error("Encrypted credential format is invalid.");
    }

    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(ivBase64, "base64"),
    );

    decipher.setAuthTag(Buffer.from(tagBase64, "base64"));

    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encryptedBase64, "base64")),
        decipher.final(),
    ]);

    return decrypted.toString("utf8");
}

function normalizeEnvironment(environment) {
    return environment === "sandbox" ? "sandbox" : "production";
}

function sanitizeSettingsInput(payload = {}) {
    return {
        businessName: String(payload.businessName || "").trim(),
        shortcode: String(payload.shortcode || "").trim(),
        consumerKey: String(payload.consumerKey || "").trim(),
        consumerSecret: String(payload.consumerSecret || "").trim(),
        passkey: String(payload.passkey || "").trim(),
        securityPin: String(payload.securityPin || "").trim(),
        defaultAccountReference: String(
            payload.defaultAccountReference || "",
        ).trim(),
        defaultTransactionDesc: String(
            payload.defaultTransactionDesc || "",
        ).trim(),
        environment: normalizeEnvironment(payload.environment),
    };
}

function validateSettingsInput(payload, options = {}) {
    const {
        requireSecrets = true,
        allowStoredSecrets = false,
        existingSettings = null,
    } = options;

    if (!payload.businessName) {
        return "Business name is required.";
    }

    if (!payload.shortcode || !/^\d{5,10}$/.test(payload.shortcode)) {
        return "Enter a valid PayBill or till shortcode.";
    }

    if (!payload.consumerKey) {
        return "Consumer Key is required.";
    }

    const hasStoredSecret = allowStoredSecrets && existingSettings?.consumerSecretEncrypted;
    const hasStoredPasskey = allowStoredSecrets && existingSettings?.passkeyEncrypted;

    if (requireSecrets && !payload.consumerSecret && !hasStoredSecret) {
        return "Consumer Secret is required.";
    }

    if (requireSecrets && !payload.passkey && !hasStoredPasskey) {
        return "Passkey is required.";
    }

    return null;
}

function buildSettingsResponse(uid, data = {}) {
    return {
        uid,
        configured: Boolean(
            data.shortcode &&
                data.consumerKey &&
                data.consumerSecretEncrypted &&
                data.passkeyEncrypted,
        ),
        businessName: data.businessName || "",
        shortcode: data.shortcode || "",
        consumerKey: data.consumerKey || "",
        environment: normalizeEnvironment(data.environment),
        defaultAccountReference: data.defaultAccountReference || "",
        defaultTransactionDesc: data.defaultTransactionDesc || "",
        hasConsumerSecret: Boolean(data.consumerSecretEncrypted),
        hasPasskey: Boolean(data.passkeyEncrypted),
        hasSecurityPin: Boolean(data.securityPinEncrypted),
        lastTestStatus: data.lastTestStatus || "idle",
        lastTestMessage: data.lastTestMessage || "",
        lastTestedAt: data.lastTestedAt || null,
        updatedAt: data.updatedAt || null,
    };
}

async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization || "";
        const token = authHeader.startsWith("Bearer ")
            ? authHeader.slice("Bearer ".length)
            : null;

        if (!token) {
            return res.status(401).json({ error: "Authentication is required." });
        }

        const decodedToken = await admin.auth().verifyIdToken(token);
        req.user = decodedToken;
        return next();
    } catch (error) {
        return res.status(401).json({
            error: "Invalid or expired authentication token.",
            details: error.message,
        });
    }
}

async function getMpesaAccessToken(settings) {
    const endpoints = mpesaEndpoints[normalizeEnvironment(settings.environment)];
    const auth = Buffer.from(
        `${settings.consumerKey}:${settings.consumerSecret}`,
    ).toString("base64");

    const response = await axios.get(endpoints.oauthUrl, {
        headers: {
            Authorization: `Basic ${auth}`,
        },
    });

    return response.data.access_token;
}

async function getStoredMpesaConfiguration(uid) {
    const doc = await mpesaSettingsCollection.doc(uid).get();

    if (!doc.exists) {
        throw new Error("Please complete your M-Pesa settings first.");
    }

    const data = doc.data();

    return {
        docRef: mpesaSettingsCollection.doc(uid),
        raw: data,
        resolved: {
            businessName: data.businessName,
            shortcode: data.shortcode,
            consumerKey: data.consumerKey,
            consumerSecret: decryptSecret(data.consumerSecretEncrypted),
            passkey: decryptSecret(data.passkeyEncrypted),
            defaultAccountReference: data.defaultAccountReference || "",
            defaultTransactionDesc: data.defaultTransactionDesc || "",
            environment: normalizeEnvironment(data.environment),
        },
    };
}

app.get("/", (req, res) => {
    res.send("Render backend is running");
});

app.get("/healthz", (req, res) => {
    res.status(200).json({ ok: true, service: "zidiflow-backend" });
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

app.post("/auth/verify-pin", requireAuth, async (req, res) => {
    try {
        const { pin } = req.body;

        if (!pin) {
            return res.status(400).json({ error: "PIN is required." });
        }

        const doc = await db.collection("mpesaSettings").doc(req.user.uid).get();

        if (!doc.exists || !doc.data().securityPinEncrypted) {
            return res.status(200).json({ verified: true, message: "No security PIN set." });
        }

        const storedPin = decryptSecret(doc.data().securityPinEncrypted);

        if (storedPin === pin) {
            return res.status(200).json({ verified: true });
        } else {
            return res.status(401).json({ verified: false, error: "Invalid Security PIN." });
        }
    } catch (error) {
        return res.status(500).json({
            error: "Failed to verify PIN.",
            details: error.message,
        });
    }
});

app.get("/settings/mpesa", requireAuth, async (req, res) => {
    try {
        const doc = await mpesaSettingsCollection.doc(req.user.uid).get();

        if (!doc.exists) {
            return res.status(200).json({
                settings: buildSettingsResponse(req.user.uid),
            });
        }

        return res.status(200).json({
            settings: buildSettingsResponse(req.user.uid, doc.data()),
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to load M-Pesa settings.",
            details: error.message,
        });
    }
});

app.post("/settings/mpesa", requireAuth, async (req, res) => {
    try {
        const payload = sanitizeSettingsInput(req.body);
        const docRef = mpesaSettingsCollection.doc(req.user.uid);
        const existingSnap = await docRef.get();
        const existingSettings = existingSnap.exists ? existingSnap.data() : null;

        const validationError = validateSettingsInput(payload, {
            requireSecrets: true,
            allowStoredSecrets: true,
            existingSettings,
        });

        if (validationError) {
            return res.status(400).json({ error: validationError });
        }

        const updatePayload = {
            businessName: payload.businessName,
            shortcode: payload.shortcode,
            consumerKey: payload.consumerKey,
            environment: payload.environment,
            defaultAccountReference:
                payload.defaultAccountReference || payload.businessName,
            defaultTransactionDesc:
                payload.defaultTransactionDesc || "Customer payment",
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            lastTestStatus: existingSettings?.lastTestStatus || "idle",
            lastTestMessage: existingSettings?.lastTestMessage || "",
            lastTestedAt: existingSettings?.lastTestedAt || null,
        };

        if (!existingSnap.exists) {
            updatePayload.createdAt = admin.firestore.FieldValue.serverTimestamp();
        }

        if (payload.consumerSecret) {
            updatePayload.consumerSecretEncrypted = encryptSecret(
                payload.consumerSecret,
            );
        }

        if (payload.passkey) {
            updatePayload.passkeyEncrypted = encryptSecret(payload.passkey);
        }

        if (payload.securityPin) {
            updatePayload.securityPinEncrypted = encryptSecret(payload.securityPin);
        }

        await docRef.set(updatePayload, { merge: true });

        const savedSnap = await docRef.get();

        return res.status(200).json({
            message: "M-Pesa settings saved successfully.",
            settings: buildSettingsResponse(req.user.uid, savedSnap.data()),
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to save M-Pesa settings.",
            details: error.message,
        });
    }
});

app.post("/settings/mpesa/test", requireAuth, async (req, res) => {
    const docRef = mpesaSettingsCollection.doc(req.user.uid);

    try {
        const payload = sanitizeSettingsInput(req.body);
        const existingSnap = await docRef.get();
        const existingSettings = existingSnap.exists ? existingSnap.data() : null;

        const validationError = validateSettingsInput(payload, {
            requireSecrets: true,
            allowStoredSecrets: true,
            existingSettings,
        });

        if (validationError) {
            return res.status(400).json({ error: validationError });
        }

        const resolvedSettings = {
            businessName: payload.businessName,
            shortcode: payload.shortcode,
            consumerKey: payload.consumerKey,
            consumerSecret:
                payload.consumerSecret ||
                decryptSecret(existingSettings.consumerSecretEncrypted),
            passkey:
                payload.passkey || decryptSecret(existingSettings.passkeyEncrypted),
            environment: payload.environment,
        };

        await getMpesaAccessToken(resolvedSettings);

        await docRef.set(
            {
                lastTestStatus: "success",
                lastTestMessage: `Connection successful in ${resolvedSettings.environment} mode.`,
                lastTestedAt: new Date().toISOString(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true },
        );

        return res.status(200).json({
            message: `Connection successful in ${resolvedSettings.environment} mode.`,
        });
    } catch (error) {
        const message =
            error.response?.data?.errorMessage ||
            error.response?.data?.error_description ||
            error.response?.data?.errorMessage ||
            error.message ||
            "Unable to validate credentials.";

        await docRef.set(
            {
                lastTestStatus: "error",
                lastTestMessage: message,
                lastTestedAt: new Date().toISOString(),
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true },
        );

        return res.status(400).json({
            error: "Failed to test M-Pesa settings.",
            details: message,
        });
    }
});

app.post("/stkpush", requireAuth, async (req, res) => {
    try {
        const { phone, amount } = req.body;

        if (!phone || !amount) {
            return res.status(400).json({
                error: "Phone number and amount are required.",
            });
        }

        if (!callbackUrl) {
            return res.status(500).json({
                error: "Missing DARAJA_CALLBACK_URL in server environment.",
            });
        }

        const formattedPhone = formatPhone(phone);
        const parsedAmount = Number(amount);

        if (!/^254\d{9}$/.test(formattedPhone)) {
            return res.status(400).json({ error: "Invalid phone number format." });
        }

        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({
                error: "Amount must be greater than 0.",
            });
        }

        const { resolved } = await getStoredMpesaConfiguration(req.user.uid);
        const accessToken = await getMpesaAccessToken(resolved);
        const timestamp = getTimestamp();
        const password = Buffer.from(
            `${resolved.shortcode}${resolved.passkey}${timestamp}`,
        ).toString("base64");
        const endpoints = mpesaEndpoints[normalizeEnvironment(resolved.environment)];

        const stkPayload = {
            BusinessShortCode: resolved.shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: "CustomerPayBillOnline",
            Amount: parsedAmount,
            PartyA: formattedPhone,
            PartyB: resolved.shortcode,
            PhoneNumber: formattedPhone,
            CallBackURL: callbackUrl,
            AccountReference:
                resolved.defaultAccountReference ||
                resolved.businessName ||
                "ZidiFlow",
            TransactionDesc:
                resolved.defaultTransactionDesc || "Customer payment",
        };

        const stkResponse = await axios.post(endpoints.stkPushUrl, stkPayload, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
            },
        });

        const checkoutRequestID = stkResponse.data.CheckoutRequestID;

        await db.collection("transactions").doc(checkoutRequestID).set({
            uid: req.user.uid,
            status: "Pending",
            amount: parsedAmount,
            phone: formattedPhone,
            mpesaCode: null,
            date: null,
            time: null,
            environment: resolved.environment,
            shortcode: resolved.shortcode,
            businessName: resolved.businessName || "",
            accountReference:
                resolved.defaultAccountReference ||
                resolved.businessName ||
                "ZidiFlow",
            transactionDesc:
                resolved.defaultTransactionDesc || "Customer payment",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return res.status(200).json({
            message:
                stkResponse.data.CustomerMessage || "STK push request submitted.",
            checkoutRequestID,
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

        const updateData = {
            merchantRequestID,
            resultCode,
            resultDesc,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        if (resultCode === 0) {
            const metadata = callback.CallbackMetadata?.Item || [];
            const amount = metadata.find((item) => item.Name === "Amount")?.Value ?? null;
            const mpesaCode =
                metadata.find((item) => item.Name === "MpesaReceiptNumber")?.Value ??
                null;
            const phone =
                metadata.find((item) => item.Name === "PhoneNumber")?.Value ?? null;
            const transactionDate =
                metadata.find((item) => item.Name === "TransactionDate")?.Value ??
                null;

            let date = null;
            let time = null;

            if (transactionDate) {
                const value = String(transactionDate);
                date = `${value.substring(0, 4)}-${value.substring(4, 6)}-${value.substring(
                    6,
                    8,
                )}`;
                time = `${value.substring(8, 10)}:${value.substring(
                    10,
                    12,
                )}:${value.substring(12, 14)}`;
            }

            // Get existing transaction to find the uid
            const trxSnap = await db.collection("transactions").doc(checkoutRequestID).get();
            const trxData = trxSnap.data() || {};
            const uid = trxData.uid;

            await db.collection("transactions").doc(checkoutRequestID).set(
                {
                    status: "Complete",
                    amount,
                    phone,
                    mpesaCode,
                    date,
                    time,
                },
                { merge: true },
            );

            // Update user metrics if uid exists
            if (uid) {
                const metricsRef = db.collection("metrics").doc(uid);
                await db.runTransaction(async (t) => {
                    const metricsDoc = await t.get(metricsRef);
                    const amountNum = Number(amount) || 0;
                    
                    if (!metricsDoc.exists) {
                        t.set(metricsRef, {
                            totalCollected: amountNum,
                            transactionCount: 1,
                            lastUpdated: admin.firestore.FieldValue.serverTimestamp()
                        });
                    } else {
                        const currentData = metricsDoc.data();
                        t.update(metricsRef, {
                            totalCollected: (currentData.totalCollected || 0) + amountNum,
                            transactionCount: (currentData.transactionCount || 0) + 1,
                            lastUpdated: admin.firestore.FieldValue.serverTimestamp()
                        });
                    }
                });
            }

            console.log("PAYMENT SUCCESS - Metrics Updated");
        } else {
            await db.collection("transactions").doc(checkoutRequestID).set(
                {
                    status: "Cancelled",
                    resultCode,
                    resultDesc,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                },
                { merge: true },
            );

            console.log("PAYMENT FAILED - Status updated to Cancelled (audit trail preserved)");
            return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
        }

        await db
            .collection("transactions")
            .doc(checkoutRequestID)
            .set(updateData, { merge: true });

        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    } catch (error) {
        console.log("Callback error:", error.message);
        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }
});

app.get("/status/:id", requireAuth, async (req, res) => {
    try {
        const doc = await db.collection("transactions").doc(req.params.id).get();

        if (!doc.exists) {
            return res.status(404).json({ error: "Transaction not found." });
        }

        const transaction = doc.data();

        if (transaction.uid !== req.user.uid) {
            return res.status(403).json({ error: "You cannot access this transaction." });
        }

        return res.status(200).json(transaction);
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
