
/* eslint-disable no-undef */

require("dotenv").config();
process.env.TZ = "Africa/Nairobi";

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
const operatorsCollection = db.collection("operators");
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

function parseMpesaTransactionDate(transactionDate) {
    if (!transactionDate) {
        const fallbackDate = new Date().toISOString().slice(0, 10);
        return { date: fallbackDate, time: null };
    }

    const value = String(transactionDate);

    return {
        date: `${value.substring(0, 4)}-${value.substring(4, 6)}-${value.substring(
            6,
            8,
        )}`,
        time: `${value.substring(8, 10)}:${value.substring(
            10,
            12,
        )}:${value.substring(12, 14)}`,
    };
}

function getFailedPaymentStatus(resultCode) {
    const code = Number(resultCode);

    if (code === 1032) return "Cancelled";
    if (code === 1037) return "No Response";
    if (code === 1) return "Declined";
    return "Failed";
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
        lastTestStatus: data.lastTestStatus || "idle",
        lastTestMessage: data.lastTestMessage || "",
        lastTestedAt: data.lastTestedAt || null,
        updatedAt: data.updatedAt || null,
    };
}

function hashPin(pin) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto
        .pbkdf2Sync(String(pin), salt, 120000, 32, "sha256")
        .toString("hex");

    return `${salt}:${hash}`;
}

function verifyPin(pin, storedHash) {
    const [salt, hash] = String(storedHash || "").split(":");

    if (!salt || !hash) return false;

    const candidate = crypto
        .pbkdf2Sync(String(pin), salt, 120000, 32, "sha256")
        .toString("hex");

    return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(hash));
}

function sanitizeOperatorInput(payload = {}) {
    return {
        name: String(payload.name || "").trim(),
        nationalId: String(payload.nationalId || "").trim(),
        phone: formatPhone(payload.phone || ""),
    };
}

function validateOperatorInput(payload) {
    if (!payload.name) return "Operator name is required.";
    if (!payload.nationalId) return "National ID is required.";
    if (!/^\d{8,9}$/.test(payload.nationalId)) return "National ID must be 8 or 9 digits.";
    if (!/^254\d{9}$/.test(payload.phone)) return "Enter a valid operator phone number.";
    return null;
}

function sanitizeOperatorForResponse(id, data = {}) {
    return {
        id,
        adminUid: data.adminUid || "",
        name: data.name || "",
        nationalId: data.nationalId || "",
        phone: data.phone || "",
        status: data.status || "active",
        activeSession: data.activeSession || null,
        isFirstLogin: Boolean(data.isFirstLogin),
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
    };
}

async function generateOperatorId() {
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const id = String(crypto.randomInt(100000, 1000000));
        const doc = await operatorsCollection.doc(id).get();

        if (!doc.exists) return id;
    }

    throw new Error("Unable to generate a unique operator ID. Please try again.");
}

function getRoleFromToken(decodedToken) {
    return decodedToken.role === "operator" ? "operator" : "admin";
}

function requireAuth(options = {}) {
    return async (req, res, next) => {
        try {
            const authHeader = req.headers.authorization || "";
            const token = authHeader.startsWith("Bearer ")
                ? authHeader.slice("Bearer ".length)
                : null;

            if (!token) {
                return res.status(401).json({ error: "Authentication is required." });
            }

            const decodedToken = await admin.auth().verifyIdToken(token);
            const role = getRoleFromToken(decodedToken);
            const operatorId = role === "operator" ? decodedToken.operatorId : null;
            const adminUid = role === "operator" ? decodedToken.adminUid : decodedToken.uid;

            req.user = decodedToken;
            req.authContext = {
                role,
                adminUid,
                operatorId,
                operatorName: decodedToken.operatorName || "",
                effectiveUid: adminUid,
            };

            if (role === "operator") {
                if (!operatorId || !adminUid) {
                    return res.status(403).json({ error: "Invalid operator session." });
                }

                const operatorSnap = await operatorsCollection.doc(operatorId).get();

                if (!operatorSnap.exists || operatorSnap.data().adminUid !== adminUid) {
                    return res.status(403).json({ 
                        error: "Operator account not found.",
                        operatorDeleted: true,
                    });
                }

                const operator = operatorSnap.data();
                req.operator = {
                    id: operatorId,
                    ...operator,
                };
                req.authContext.operatorName = operator.name || req.authContext.operatorName;

                if (operator.status !== "active" && !options.allowSuspendedOperator) {
                    return res.status(403).json({
                        error: "Operator account is suspended.",
                        operatorSuspended: true,
                    });
                }
            }

            return next();
        } catch (error) {
            return res.status(401).json({
                error: "Invalid or expired authentication token.",
                details: error.message,
            });
        }
    };
}

async function requireAdmin(req, res, next) {
    if (req.authContext?.role !== "admin") {
        return res.status(403).json({ error: "Administrator access is required." });
    }

    return next();
}

const requireActiveAuth = requireAuth();
const requireProfileAuth = requireAuth({ allowSuspendedOperator: true });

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
        const { email, operatorId, deviceSessionId } = req.body;

        if (!email && !operatorId) {
            return res.status(400).json({ error: "Email or Operator ID is required." });
        }

        if (operatorId) {
            const uid = `operator_${operatorId}`;
            const docRef = operatorsCollection.doc(operatorId);
            const snap = await docRef.get();

            if (!snap.exists) {
                return res.status(200).json({
                    exists: false,
                    blocked: false,
                    uid: uid,
                });
            }

            const data = snap.data();
            const activeSession = data?.activeSession || null;

            if (activeSession && activeSession !== deviceSessionId) {
                return res.status(200).json({
                    exists: true,
                    blocked: true,
                    uid: uid,
                });
            }

            return res.status(200).json({
                exists: true,
                blocked: false,
                uid: uid,
            });
        } else {
            // For admins/email-based login
            try {
                const userRecord = await admin.auth().getUserByEmail(email);
                const uid = userRecord.uid;
                const docRef = db.collection("users").doc(uid);
                const snap = await docRef.get();

                if (!snap.exists) {
                    // Allow any user who exists in Firebase Auth (password or Google/OAuth).
                    // claimSessionLock will create the Firestore doc on first login.
                    const hasKnownProvider = userRecord.providerData.some(
                        (info) =>
                            info.providerId === "password" ||
                            info.providerId === "google.com",
                    );

                    if (!hasKnownProvider) {
                        return res.status(200).json({
                            exists: false,
                            blocked: false,
                        });
                    }

                    // User exists in Firebase Auth but hasn't created a Firestore doc yet
                    return res.status(200).json({
                        exists: true,
                        blocked: false,
                        uid: uid,
                    });
                }

                const data = snap.data();
                const activeSession = data?.activeSession || null;

                if (activeSession && activeSession !== deviceSessionId) {
                    return res.status(200).json({
                        exists: true,
                        blocked: true,
                        uid: uid,
                    });
                }

                return res.status(200).json({
                    exists: true,
                    blocked: false,
                    uid: uid,
                });
            } catch (authError) {
                if (authError.code === "auth/user-not-found") {
                    return res.status(200).json({
                        exists: false,
                        blocked: false,
                    });
                }
                throw authError;
            }
        }
    } catch (error) {
        return res.status(500).json({
            error: "Failed to check session.",
            details: error.message,
        });
    }
});

app.post("/auth/clear-session", async (req, res) => {
    try {
        const { email, operatorId, deviceSessionId } = req.body;

        if (!email && !operatorId) {
            return res.status(400).json({ error: "Email or Operator ID is required." });
        }

        if (!deviceSessionId) {
            return res.status(400).json({ error: "Device Session ID is required." });
        }

        let docRef;

        if (operatorId) {
            docRef = operatorsCollection.doc(operatorId);
        } else {
            try {
                const userRecord = await admin.auth().getUserByEmail(email);
                docRef = db.collection("users").doc(userRecord.uid);
            } catch (authError) {
                if (authError.code === "auth/user-not-found") {
                    return res.status(200).json({ success: true, message: "User not found, nothing to clear." });
                }
                throw authError;
            }
        }

        const snap = await docRef.get();

        if (!snap.exists) {
            return res.status(200).json({ success: true, message: "Record not found, nothing to clear." });
        }

        const data = snap.data();
        if (data.activeSession === deviceSessionId) {
            await docRef.update({
                activeSession: admin.firestore.FieldValue.delete(),
            });
            return res.status(200).json({ success: true, message: "Session cleared." });
        }

        return res.status(200).json({ success: true, message: "Session mismatch or already cleared." });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to clear session.",
            details: error.message,
        });
    }
});

app.get("/auth/profile", requireProfileAuth, async (req, res) => {
    try {
        if (req.authContext.role === "operator") {
            const adminSettingsSnap = await mpesaSettingsCollection.doc(req.authContext.adminUid).get();
            return res.status(200).json({
                role: "operator",
                adminUid: req.authContext.adminUid,
                businessName: adminSettingsSnap.data()?.businessName || "",
                operator: sanitizeOperatorForResponse(
                    req.authContext.operatorId,
                    req.operator,
                ),
            });
        }

        const userSnap = await db.collection("users").doc(req.user.uid).get();
        const settingsSnap = await mpesaSettingsCollection.doc(req.user.uid).get();

        return res.status(200).json({
            role: "admin",
            uid: req.user.uid,
            email: req.user.email || userSnap.data()?.email || "",
            businessName:
                settingsSnap.data()?.businessName ||
                userSnap.data()?.businessName ||
                "",
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to load profile.",
            details: error.message,
        });
    }
});

app.post("/auth/operator-login", async (req, res) => {
    try {
        const operatorId = String(req.body.operatorId || "").trim();
        const pin = String(req.body.pin || "").trim();

        if (!/^\d{6}$/.test(operatorId)) {
            return res.status(400).json({ error: "Enter a valid 6-digit operator ID." });
        }

        const operatorRef = operatorsCollection.doc(operatorId);
        const operatorSnap = await operatorRef.get();

        if (!operatorSnap.exists) {
            return res.status(404).json({ error: "Operator account not found." });
        }

        const operator = operatorSnap.data();

        if (operator.status !== "active") {
            return res.status(403).json({
                error: "Operator account is suspended.",
                operatorSuspended: true,
            });
        }

        if (operator.isFirstLogin) {
            if (!pin) {
                return res.status(200).json({
                    requiresPinSetup: true,
                    operator: sanitizeOperatorForResponse(operatorId, operator),
                });
            }

            if (!/^\d{4}$/.test(pin)) {
                return res.status(400).json({ error: "PIN must be exactly 4 digits." });
            }

            await operatorRef.set(
                {
                    pin: hashPin(pin),
                    isFirstLogin: false,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                },
                { merge: true },
            );
        } else if (!pin) {
            return res.status(200).json({
                requiresPin: true,
                operator: sanitizeOperatorForResponse(operatorId, operator),
            });
        } else if (!verifyPin(pin, operator.pin)) {
            return res.status(401).json({ error: "Invalid operator ID or PIN." });
        }

        const latestOperatorSnap = await operatorRef.get();
        const latestOperator = latestOperatorSnap.data();

        // Lock the session for the operator
        const deviceSessionId = String(req.body.deviceSessionId || "").trim();
        if (deviceSessionId) {
            await operatorRef.update({
                activeSession: deviceSessionId,
            });
        }

        // Use a descriptive UID to ensure it meets Firebase internal requirements and avoids collisions
        const operatorUid = `operator_${operatorId}`;
        const customToken = await admin.auth().createCustomToken(
            operatorUid,
            {
                role: "operator",
                adminUid: latestOperator.adminUid,
                operatorId: operatorId,
                operatorName: latestOperator.name || "",
            },
        );

        return res.status(200).json({
            customToken,
            requiresPinSetup: false,
            operator: sanitizeOperatorForResponse(operatorId, latestOperator),
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to log in operator.",
            details: error.message,
        });
    }
});

app.get("/operators", requireActiveAuth, requireAdmin, async (req, res) => {
    try {
        const snapshot = await operatorsCollection
            .where("adminUid", "==", req.user.uid)
            .orderBy("createdAt", "desc")
            .get();

        return res.status(200).json({
            operators: snapshot.docs.map((doc) =>
                sanitizeOperatorForResponse(doc.id, doc.data()),
            ),
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to load operators.",
            details: error.message,
        });
    }
});

app.post("/operators", requireActiveAuth, requireAdmin, async (req, res) => {
    try {
        const payload = sanitizeOperatorInput(req.body);
        const validationError = validateOperatorInput(payload);

        if (validationError) {
            return res.status(400).json({ error: validationError });
        }

        const operatorId = await generateOperatorId();
        const operatorPayload = {
            id: operatorId,
            adminUid: req.user.uid,
            name: payload.name,
            nationalId: payload.nationalId,
            phone: payload.phone,
            pin: "",
            status: "active",
            isFirstLogin: true,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        await operatorsCollection.doc(operatorId).set(operatorPayload);
        const savedSnap = await operatorsCollection.doc(operatorId).get();

        return res.status(201).json({
            operator: sanitizeOperatorForResponse(operatorId, savedSnap.data()),
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to create operator.",
            details: error.message,
        });
    }
});

app.patch("/operators/:id", requireActiveAuth, requireAdmin, async (req, res) => {
    try {
        const operatorId = String(req.params.id || "").trim();

        if (!/^\d{6}$/.test(operatorId)) {
            return res.status(400).json({ error: "Invalid operator ID." });
        }

        const operatorRef = operatorsCollection.doc(operatorId);
        const operatorSnap = await operatorRef.get();

        if (!operatorSnap.exists || operatorSnap.data().adminUid !== req.user.uid) {
            return res.status(404).json({ error: "Operator not found." });
        }

        const updatePayload = {
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        if (req.body.name !== undefined || req.body.nationalId !== undefined || req.body.phone !== undefined) {
            const current = operatorSnap.data();
            const payload = sanitizeOperatorInput({
                name: req.body.name ?? current.name,
                nationalId: req.body.nationalId ?? current.nationalId,
                phone: req.body.phone ?? current.phone,
            });
            const validationError = validateOperatorInput(payload);

            if (validationError) {
                return res.status(400).json({ error: validationError });
            }

            updatePayload.name = payload.name;
            updatePayload.nationalId = payload.nationalId;
            updatePayload.phone = payload.phone;
        }

        if (req.body.status !== undefined) {
            if (!["active", "suspended"].includes(req.body.status)) {
                return res.status(400).json({ error: "Invalid operator status." });
            }

            updatePayload.status = req.body.status;
        }

        if (req.body.resetPin) {
            updatePayload.pin = "";
            updatePayload.isFirstLogin = true;
        }

        await operatorRef.set(updatePayload, { merge: true });
        const savedSnap = await operatorRef.get();

        return res.status(200).json({
            operator: sanitizeOperatorForResponse(operatorId, savedSnap.data()),
        });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to update operator.",
            details: error.message,
        });
    }
});

app.delete("/operators/:id", requireActiveAuth, requireAdmin, async (req, res) => {
    try {
        const operatorId = String(req.params.id || "").trim();
        const operatorRef = operatorsCollection.doc(operatorId);
        const operatorSnap = await operatorRef.get();

        if (!operatorSnap.exists || operatorSnap.data().adminUid !== req.user.uid) {
            return res.status(404).json({ error: "Operator not found." });
        }

        await operatorRef.delete();

        return res.status(200).json({ message: "Operator deleted." });
    } catch (error) {
        return res.status(500).json({
            error: "Failed to delete operator.",
            details: error.message,
        });
    }
});

app.get("/settings/mpesa", requireActiveAuth, requireAdmin, async (req, res) => {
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

app.post("/settings/mpesa", requireActiveAuth, requireAdmin, async (req, res) => {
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

app.post("/settings/mpesa/test", requireActiveAuth, requireAdmin, async (req, res) => {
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

app.post("/stkpush", requireActiveAuth, async (req, res) => {
    try {
        const { phone, amount } = req.body;
        const requestedAccountReference = String(
            req.body.accountReference || "",
        ).trim();
        const items = Array.isArray(req.body.items)
            ? req.body.items.slice(0, 100).map((item) => ({
                id: String(item?.id || ""),
                name: String(item?.name || "Item").slice(0, 200),
                quantity: Math.max(0, Number(item?.quantity) || 0),
                unitCost: Math.max(0, Number(item?.unitCost) || 0),
                onSale: Boolean(item?.onSale),
                originalUnitCost: item?.originalUnitCost == null
                    ? null
                    : Math.max(0, Number(item.originalUnitCost) || 0),
            })).filter((item) => item.quantity > 0)
            : [];
        const subtotal = Math.max(0, Number(req.body.subtotal) || 0);
        const discount = Math.max(0, Number(req.body.discount) || 0);
        const saleSavings = Math.max(0, Number(req.body.saleSavings) || 0);
        const paymentMethod = String(req.body.paymentMethod || "M-PESA").toUpperCase();
        const totalAmount = req.body.totalAmount ? Math.max(0, Number(req.body.totalAmount) || 0) : parsedAmount;
        const splitCash = Math.max(0, Number(req.body.splitCash) || 0);
        const splitMpesa = Math.max(0, Number(req.body.splitMpesa) || 0);
        const splitTendered = Math.max(0, Number(req.body.splitTendered) || 0);
        const splitChange = Math.max(0, Number(req.body.splitChange) || 0);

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

        const effectiveUid = req.authContext.effectiveUid;
        const { resolved } = await getStoredMpesaConfiguration(effectiveUid);
        const accessToken = await getMpesaAccessToken(resolved);
        const timestamp = getTimestamp();
        const password = Buffer.from(
            `${resolved.shortcode}${resolved.passkey}${timestamp}`,
        ).toString("base64");
        const endpoints = mpesaEndpoints[normalizeEnvironment(resolved.environment)];
        const accountReference =
            requestedAccountReference ||
            resolved.defaultAccountReference ||
            resolved.businessName ||
            "ZidiFlow";
        const transactionDesc =
            resolved.defaultTransactionDesc || "Customer payment";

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
            AccountReference: accountReference,
            TransactionDesc: transactionDesc,
        };

        const stkResponse = await axios.post(endpoints.stkPushUrl, stkPayload, {
            headers: {
                Authorization: `Bearer ${accessToken}`,
            },
        });

        const checkoutRequestID = stkResponse.data.CheckoutRequestID;

        await db.collection("transactions").doc(checkoutRequestID).set({
            uid: effectiveUid,
            operatorId: req.authContext.operatorId || null,
            operatorName: req.authContext.operatorName || "",
            status: "Pending",
            amount: totalAmount,
            mpesaAmount: parsedAmount,
            paymentMethod,
            splitCash: splitCash > 0 ? splitCash : null,
            splitMpesa: splitMpesa > 0 ? splitMpesa : null,
            tenderedAmount: splitTendered > 0 ? splitTendered : null,
            balance: splitChange > 0 ? splitChange : null,
            phone: formattedPhone,
            mpesaCode: null,
            date: null,
            time: null,
            environment: resolved.environment,
            shortcode: resolved.shortcode,
            businessName: resolved.businessName || "",
            accountReference,
            transactionDesc,
            items,
            subtotal,
            discount,
            saleSavings,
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
            const { date, time } = parseMpesaTransactionDate(transactionDate);
            const amountValue = Number(amount) || 0;
            const transactionRef = db.collection("transactions").doc(checkoutRequestID);

            await db.runTransaction(async (firestoreTransaction) => {
                const transactionSnap = await firestoreTransaction.get(transactionRef);
                const existingTransaction = transactionSnap.exists
                    ? transactionSnap.data()
                    : {};
                const isSplit = existingTransaction.paymentMethod === "SPLIT";
                const finalAmount = isSplit && existingTransaction.amount ? existingTransaction.amount : amount;
                const effectiveMetricsAmount = Number(finalAmount) || amountValue;
                const shouldUpdateMetrics =
                    existingTransaction.uid &&
                    existingTransaction.status !== "Complete" &&
                    effectiveMetricsAmount > 0;

                firestoreTransaction.set(
                    transactionRef,
                    {
                        ...updateData,
                        status: "Complete",
                        amount: finalAmount,
                        mpesaAmount: amount,
                        phone: existingTransaction.phone || phone,
                        mpesaCode,
                        date,
                        time,
                    },
                    { merge: true },
                );

                if (shouldUpdateMetrics) {
                    const adminMetricRef = db
                        .collection("paymentMetrics")
                        .doc(existingTransaction.uid)
                        .collection("daily")
                        .doc(date);

                    firestoreTransaction.set(
                        adminMetricRef,
                        {
                            uid: existingTransaction.uid,
                            date,
                            total: admin.firestore.FieldValue.increment(effectiveMetricsAmount),
                            count: admin.firestore.FieldValue.increment(1),
                            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                        },
                        { merge: true },
                    );

                    if (existingTransaction.operatorId) {
                        const operatorMetricRef = db
                            .collection("paymentMetrics")
                            .doc(`operator_${existingTransaction.operatorId}`)
                            .collection("daily")
                            .doc(date);

                        firestoreTransaction.set(
                            operatorMetricRef,
                            {
                                operatorId: existingTransaction.operatorId,
                                adminUid: existingTransaction.uid,
                                date,
                                total: admin.firestore.FieldValue.increment(effectiveMetricsAmount),
                                count: admin.firestore.FieldValue.increment(1),
                                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                            },
                            { merge: true },
                        );
                    }
                }
            });
        } else {
            await db.collection("transactions").doc(checkoutRequestID).set(
                {
                    ...updateData,
                    status: getFailedPaymentStatus(resultCode),
                },
                { merge: true },
            );

            return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
        }

        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    } catch (error) {
        console.error("Callback error:", error.message);
        return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }
});

app.get("/status/:id", requireActiveAuth, async (req, res) => {
    try {
        const doc = await db.collection("transactions").doc(req.params.id).get();

        if (!doc.exists) {
            return res.status(404).json({ error: "Transaction not found." });
        }

        const transaction = doc.data();

        if (transaction.uid !== req.authContext.effectiveUid) {
            return res.status(403).json({ error: "You cannot access this transaction." });
        }

        if (
            req.authContext.role === "operator" &&
            transaction.operatorId !== req.authContext.operatorId
        ) {
            return res.status(403).json({ error: "You cannot access this transaction." });
        }

        if (["Cancelled", "No Response", "Declined", "Failed"].includes(transaction.status)) {
            await doc.ref.delete();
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
