/*disable ESLint for this file as it is a simple Express server and may not follow all best practices*/
/* eslint-disable no-undef */
const express = require("express");
const axios = require("axios");
const cors = require("cors");
require("dotenv").config();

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

app.post("/stkpush", async (req, res) => {
  try {
    const { phone, amount } = req.body;

    if (!phone || !amount) {
      return res.status(400).json({ error: "Phone and amount are required." });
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
      AccountReference: "DemoTest",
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

app.post("/callback", (req, res) => {
  try {
    const callback = req.body.Body.stkCallback;

    console.log("FULL CALLBACK:", JSON.stringify(callback, null, 2));

    const resultCode = callback.ResultCode;
    const resultDesc = callback.ResultDesc;

    if (resultCode === 0) {
      const metadata = callback.CallbackMetadata.Item;

      const amount = metadata.find(i => i.Name === "Amount")?.Value;
      const mpesaCode = metadata.find(i => i.Name === "MpesaReceiptNumber")?.Value;
      const phone = metadata.find(i => i.Name === "PhoneNumber")?.Value;

      console.log("✅ PAYMENT SUCCESS");
      console.log({ amount, mpesaCode, phone });

    } else {
      console.log("❌ PAYMENT FAILED");
      console.log(resultDesc);
    }

    res.json({ ResultCode: 0, ResultDesc: "Accepted" });

  } catch (error) {
    console.log("Callback error:", error.message);
    res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});