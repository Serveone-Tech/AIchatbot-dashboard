require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const session = require('express-session');
const MongoStore = require('connect-mongo').default; // Correct import for version 4+
const crypto = require('crypto');
const axios = require('axios');
const cheerio = require('cheerio');
const Razorpay = require('razorpay');
const archiver = require('archiver');
// ... existing imports ...
const crawlWebsite = require('./crawler'); // Import the new crawler

// [ADD THIS] Import Rate Limit
const rateLimit = require('express-rate-limit');

// Initialize Stripe (Prevent crash if key is missing)
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

const app = express();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 requests per windowMs
    message: "Too many attempts from this IP, please try again after 15 minutes",
    standardHeaders: true, 
    legacyHeaders: false,
});

// [ADD THIS] Apply to Login and Signup
app.use('/signup', authLimiter);
app.use('/login', authLimiter);

// --- 1. DATABASE SETUP ---
const MONGODB_URI = process.env.MONGODB_URI; 
mongoose.connect(MONGODB_URI)
    .then(() => console.log(">> Connected to MongoDB Atlas"))
    .catch(err => console.error("Database connection error:", err));

// Client Schema (The Bot Owner)
const userSchema = new mongoose.Schema({
    username: String,
    email: { type: String, unique: true },
    password: { type: String },
    userKey: { type: String, unique: true },
    botName: { type: String, default: 'Zalgo Assistant' },
    websiteUrl: String,
    scrapedData: String,
    emailEnabled: { type: Boolean, default: false },
    emailUser: String, // The Client's Gmail
    emailPass: String, // The Client's App Password
    themeColor: { type: String, default: '#2563eb' },
    logoPath: String,
    plan: { type: String, default: 'Free Trial' }
});

// Interaction Schema (The End-User Conversations)
const interactionSchema = new mongoose.Schema({
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: String,
    userEmail: String,
    location: String,
    question: String,
    answer: String,
    timestamp: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Interaction = mongoose.model('Interaction', interactionSchema);

// --- 2. CONFIGURATIONS ---
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: process.env.SESSION_SECRET || 'zalgo-super-secret-key',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: MONGODB_URI }),
    cookie: { secure: false, maxAge: 1000 * 60 * 60 * 24 }
}));

const upload = multer({ 
    storage: multer.diskStorage({
        destination: './public/uploads/',
        filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
    })
});

// --- 3. HELPERS ---
const generateUserKey = () => 'ZA-' + crypto.randomBytes(4).toString('hex').toUpperCase();

// Middleware to protect internal routes
async function checkAuth(req, res, next) {
    if (req.session.userId) {
        const user = await User.findById(req.session.userId);
        if (user) { req.user = user; return next(); }
    }
    res.redirect('/login');
}

// Scraper Function (Updated)

// --- 4. API & INTERNAL ROUTES (For Python Bot) ---

// --- PROXY ROUTE: Node.js -> Python AI ---
app.post('/api/generate', async (req, res) => {
    try {
        // 1. Get data from the frontend (plugin.js)
        const { contents, userKey, userName, userEmail, latitude, longitude, history } = req.body;

        // 2. Forward it to your Python Backend (Flask)
        // Assuming Python is running on port 5000 on the same server
        const pythonResponse = await axios.post('http://127.0.0.1:5000/api/generate', {
            contents,
            userKey,
            userName,
            userEmail,
            latitude,
            longitude,
            history
        });

        // 3. Send Python's answer back to the frontend
        res.json(pythonResponse.data);

    } catch (err) {
        console.error("AI Proxy Error:", err.message);
        // Fallback response if Python is offline
        res.status(500).json({ 
            text: "I'm having trouble connecting to my brain right now. Please try again later.",
            error: "AI Service Unavailable"
        });
    }
});

app.post('/internal/log-interaction', async (req, res) => {
    try {
        const { userKey, userName, userEmail, location, question, answer } = req.body;

        // 1. Find the Client (The Bot Owner)
        const client = await User.findOne({ userKey });
        if (!client) return res.status(404).json({ error: "Client not found" });

        // 2. Save the Interaction to Database (Always do this)
        await Interaction.create({
            clientId: client._id,
            userName, 
            userEmail, 
            location, 
            question, 
            answer
        });

        // 3. --- EMAIL AUTOMATION LOGIC ---
        // We check:
        // A. Is the feature enabled?
        // B. Do we have the client's Gmail credentials?
        // C. Is the user's email valid?
        if (client.emailEnabled && client.emailUser && client.emailPass && userEmail && userEmail.includes('@')) {
            
            // 4. Check if this is a NEW user
            // We count how many times this email has appeared for this client.
            // Since we JUST saved the interaction above, if the count is exactly 1, it's their first time.
            const previousInteractions = await Interaction.countDocuments({ 
                clientId: client._id, 
                userEmail: userEmail 
            });

            if (previousInteractions === 1) {
                console.log(`>> New Lead Detected! Sending Auto-Email from ${client.emailUser} to ${userEmail}`);

                // Create a temporary transporter using the CLIENT'S credentials
                const clientTransporter = nodemailer.createTransport({
                    service: 'gmail',
                    auth: {
                        user: client.emailUser,
                        pass: client.emailPass
                    }
                });

                // Configure the email
                const mailOptions = {
                    from: `"${client.botName}" <${client.emailUser}>`,
                    to: userEmail,
                    subject: `Welcome to ${client.botName}!`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
                            <h2 style="color: #4f46e5;">Hello ${userName || 'there'},</h2>
                            <p>Thank you for chatting with <strong>${client.botName}</strong>.</p>
                            <p>We received your inquiry regarding: <em>"${question}"</em></p>
                            <br>
                            <p>Our AI has answered your question, but if you need further human assistance, please simply reply to this email.</p>
                            <br>
                            <hr style="border: 0; border-top: 1px solid #eee;">
                            <p style="font-size: 12px; color: #888;">Powered by Zalgo AI</p>
                        </div>
                    `
                };

                // Send the email (Asynchronous - don't wait for it to block the response)
                clientTransporter.sendMail(mailOptions, (err, info) => {
                    if (err) {
                        console.error(">> Auto-Email Failed:", err.message);
                    } else {
                        console.log(">> Auto-Email Sent Successfully");
                    }
                });
            }
        }
        // ---------------------------------

        res.json({ success: true });

    } catch (err) { 
        console.error("Interaction Log Error:", err);
        res.status(500).json({ error: "Logging failed" }); 
    }
});

app.get('/internal/user-info/:userKey', async (req, res) => {
    try {
        const user = await User.findOne({ userKey: req.params.userKey });
        if (!user) return res.status(404).json({ error: "User not found" });
        res.json({
            botName: user.botName,
            scrapedData: user.scrapedData,
            plan: user.plan
        });
    } catch (err) { res.status(500).json({ error: "Server error" }); }
});

app.get('/api/plugin-config/:userKey', async (req, res) => {
    try {
        const user = await User.findOne({ userKey: req.params.userKey });
        if (!user) return res.status(404).json({ error: "Invalid Key" });
        res.json({
            botName: user.botName,
            themeColor: user.themeColor,
            logoPath: user.logoPath ? `${req.protocol}://${req.get('host')}${user.logoPath}` : 'https://ik.imagekit.io/8ds5n7ihs/default.png'
        });
    } catch (err) { res.status(500).json({ error: "Server error" }); }
});
// --- NEW: Helper Routes for Signup Page ---

// 1. Check if Email Exists (Used by signup.ejs real-time check)
app.post('/api/check-email', async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });
        // Returns true if user exists, false if available
        res.json({ exists: !!user }); 
    } catch (err) {
        res.status(500).json({ error: "Check failed" });
    }
});

// 2. Google Auth Handler (Used by signup.ejs Google Button)
// Note: You need to install: npm install google-auth-library
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client("568289582958-qbn7omd9egpbrpjoe1uhnqubvru29r5l.apps.googleusercontent.com");

app.post('/api/google-auth', async (req, res) => {
    try {
        const { token } = req.body;
        const ticket = await googleClient.verifyIdToken({
            idToken: token,
            audience: "568289582958-qbn7omd9egpbrpjoe1uhnqubvru29r5l.apps.googleusercontent.com"
        });
        const payload = ticket.getPayload();
        const { email, name } = payload;

        let user = await User.findOne({ email });
        let isNewUser = false;

        if (!user) {
            // Create new user from Google data
            user = await User.create({
                username: name,
                email: email,
                userKey: generateUserKey(),
                password: "" // No password for Google users
            });
            isNewUser = true;
        }

        // Log them in
        req.session.userId = user._id;
        res.json({ success: true, isNewUser });

    } catch (err) {
        console.error("Google Auth Error:", err);
        res.status(400).json({ success: false });
    }
});

// --- RAZORPAY SUBSCRIPTION ROUTES ---

// 1. Create Subscription (Frontend calls this when user clicks "Subscribe")
app.post('/api/create-subscription', checkAuth, async (req, res) => {
    try {
        // REPLACE THIS with your actual Plan ID from Razorpay Dashboard
        const PLAN_ID = 'plan_YOUR_REAL_PLAN_ID_HERE'; 

        const subscription = await razorpay.subscriptions.create({
            plan_id: PLAN_ID,
            customer_notify: 1,
            total_count: 12, // Bill for 12 months (or change as needed)
            quantity: 1,
            notes: {
                userId: req.user._id.toString() // Track who bought it
            }
        });

        res.json({
            subscription_id: subscription.id,
            key_id: process.env.RAZORPAY_KEY_ID
        });

    } catch (err) {
        console.error("Subscription Create Error:", err);
        res.status(500).json({ error: "Could not create subscription" });
    }
});

// 2. Verify Subscription (Called after payment succeeds)
app.post('/api/verify-subscription', checkAuth, async (req, res) => {
    try {
        const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = req.body;

        // Verify the signature to ensure payment is real
        const body = razorpay_payment_id + "|" + razorpay_subscription_id;
        
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(body.toString())
            .digest('hex');

        if (expectedSignature === razorpay_signature) {
            // --- PAYMENT SUCCESSFUL ---
            
            // Update User Plan in Database
            const user = req.user;
            user.plan = "Pro Plan"; // Set the new plan
            await user.save();

            res.json({ success: true, message: "Subscription Activated!" });
        } else {
            res.status(400).json({ success: false, error: "Invalid Signature" });
        }

    } catch (err) {
        console.error("Verification Error:", err);
        res.status(500).json({ error: "Verification failed" });
    }
});
// --- 5. PAGE ROUTES ---

// FIX: Root route handles both Guest (Landing) and User (Dashboard)
app.get('/', async (req, res) => {
    try {
        if (req.session.userId) {
            // User is logged in -> Show Dashboard
            const user = await User.findById(req.session.userId);
            if (user) {
                const interactions = await Interaction.find({ clientId: user._id }).sort({ timestamp: -1 });
                return res.render('dashboard', { 
                    username: user.username, 
                    plan: user.plan,
                    interactions: interactions 
                });
            }
        }
        // User is NOT logged in -> Show Landing Page
        res.render('landing');
    } catch (err) {
        console.error("Root Error:", err);
        res.render('landing');
    }
});

app.get('/features', (req, res) => res.render('features'));
app.get('/pricing', (req, res) => res.render('pricing'));
app.get('/how-it-works', (req, res) => res.render('how-it-works'));
app.get('/privacy', (req, res) => res.render('privacy', { chatbotName: 'Zalgo Assistant' }));

app.post('/signup', async (req, res) => {
    const { username, email, password } = req.body;

    // --- 1. NEW: Strong Password Check ---
    // Rules: At least 6 chars, 1 Uppercase, 1 Lowercase, 1 Number, 1 Special Char
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/;

    if (!passwordRegex.test(password)) {
        // If password is weak, stop here and send error
        return res.status(400).send("Password is too weak. It must be 6+ chars with Uppercase, Lowercase, Number & Special Symbol.");
    }
    // -------------------------------------

    try {
        if (await User.findOne({ email })) return res.status(400).send('Email exists!');
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await User.create({ 
            username, email, password: hashedPassword, userKey: generateUserKey() 
        });
        
        req.session.userId = user._id;
        res.redirect('/onboarding');
    } catch (err) { 
        console.error(err); // Good to log the actual error for debugging
        res.status(500).send("Signup error"); 
    }
});
// --- UPDATED SAVE ROUTE ---
app.post('/save-customization', checkAuth, upload.fields([{ name: 'logo' }]), async (req, res) => {
    try {
        const user = req.user;
        user.botName = req.body.botName || user.botName;
        user.themeColor = req.body.themeColor || user.themeColor;
        // --- NEW: Save Email Settings ---
        user.emailEnabled = req.body.emailEnabled === 'true'; // Checkbox sends "true" or nothing
        user.emailUser = req.body.emailUser || user.emailUser;
        user.emailPass = req.body.emailPass || user.emailPass;
        
        // 1. Website Crawling Logic
        if (req.body.websiteUrl) {
            user.websiteUrl = req.body.websiteUrl;
            
            // Crawl the site
            const scrapedContent = await crawlWebsite(req.body.websiteUrl, 15);
            
            if (scrapedContent) {
                user.scrapedData = scrapedContent; // Keep saving to Mongo for backup
                
                // --- NEW: Trigger Python Training ---
                try {
                    await axios.post('http://127.0.0.1:5000/api/train', {
                        userKey: user.userKey,
                        scrapedData: scrapedContent
                    });
                    console.log(">> Python AI successfully trained on new data.");
                } catch (pyErr) {
                    console.error(">> Training Failed:", pyErr.message);
                }
                // ------------------------------------
            }
        }
        // 2. Logo Upload Logic (Restored)
        if (req.files['logo']) {
            user.logoPath = '/uploads/' + req.files['logo'][0].filename;
        }

        // 3. Save & Redirect
        await user.save();
        
        const type = req.body.integrationType;
        if (type === 'wordpress') return res.redirect('/download-plugin');
        if (type === 'managed') return res.render('managed-success', { user });
        
        // NEW: Go to Demo Page instead of Dashboard
        res.redirect('/demo'); 
        
    } catch (err) {
        console.error(err);
        res.status(500).send("Error saving config");
    }
});

// --- UPDATED DOWNLOAD ROUTE ---
app.get('/download-plugin', checkAuth, (req, res) => {
    const userKey = req.user.userKey;
    
    // Automatically detect your current server (localhost or domain)
    const currentHost = `${req.protocol}://${req.get('host')}`; 

    res.attachment('zalgo-chatbot.zip');
    
    const archive = archiver('zip');
    archive.pipe(res);

    // Dynamic plugin code
    const pluginCode = `<?php
    /*
    Plugin Name: ${req.user.botName}
    Description: AI Assistant for your site.
    Version: 1.0
    */
    add_action('wp_footer', function() {
        // Now points to YOUR server automatically
        echo '<script src="${currentHost}/plugin.js" data-key="${userKey}"></script>';
    }); ?>`;

    archive.append(pluginCode, { name: 'zalgo-plugin/zalgo-bot.php' });
    archive.finalize();
});

// Settings & Auth Routes
app.get('/onboarding', checkAuth, (req, res) => res.render('onboarding'));
app.get('/login', (req, res) => res.render('login'));
// Signup page show karne ke liye (GET route)
app.get('/signup', (req, res) => res.render('signup'));
app.get('/settings', checkAuth, (req, res) => res.render('settings', { user: req.user }));
app.get('/demo', checkAuth, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);
        res.render('demo', {
            // Pass the data needed for the iframe and the bot script
            websiteUrl: user.websiteUrl,
            botName: user.botName,
            userKey: user.userKey
        });
    } catch (err) {
        res.redirect('/');
    }
});
app.get('/billing', checkAuth, (req, res) => res.render('billing', { username: req.user.username, plan: req.user.plan }));
app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

app.listen(3000, () => console.log('>> Server running at http://localhost:3000'));