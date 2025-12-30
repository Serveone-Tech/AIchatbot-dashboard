<?php
/**
 * Plugin Name: Zalgo Assistant with Settings
 * Description: AI Chatbot for Bioage (Chatbot & Login Modal only).
 * Version: 1.2
 */

if ( ! defined( 'ABSPATH' ) ) exit;

// --- STEP 1: SETTINGS DASHBOARD ---
add_action('admin_menu', 'zalgo_create_menu');
function zalgo_create_menu() {
    add_menu_page('Zalgo Settings', 'Zalgo Chatbot', 'manage_options', 'zalgo-settings-page', 'zalgo_settings_html', 'dashicons-robot');
}

function zalgo_settings_html() {
    ?>
    <div class="wrap">
        <h1>Zalgo Chatbot Settings</h1>
        <form method="post" action="options.php">
            <?php
            settings_fields('zalgo_settings_group');
            do_settings_sections('zalgo-settings-page');
            submit_button();
            ?>
        </form>
    </div>
    <?php
}

add_action('admin_init', 'zalgo_register_settings');
function zalgo_register_settings() {
    register_setting('zalgo_settings_group', 'zalgo_api_url');
    register_setting('zalgo_settings_group', 'zalgo_bot_name');
    add_settings_section('zalgo_main_section', 'Main Configuration', null, 'zalgo-settings-page');
    add_settings_field('zalgo_api_url', 'Your API URL', 'zalgo_url_field_html', 'zalgo-settings-page', 'zalgo_main_section');
    add_settings_field('zalgo_bot_name', 'Assistant Name', 'zalgo_name_field_html', 'zalgo-settings-page', 'zalgo_main_section');
}

function zalgo_url_field_html() {
    $val = get_option('zalgo_api_url', 'http://13.60.245.239/api/generate');
    echo '<input type="text" name="zalgo_api_url" value="' . esc_attr($val) . '" class="regular-text">';
}

function zalgo_name_field_html() {
    $val = get_option('zalgo_bot_name', 'Zalgo Assistant');
    echo '<input type="text" name="zalgo_bot_name" value="' . esc_attr($val) . '" class="regular-text">';
}

// --- STEP 2: RENDER CHATBOT & MODAL ---
add_action('wp_footer', 'zalgo_display_chatbot');
function zalgo_display_chatbot() {
    $api_url = get_option('zalgo_api_url', 'http://13.60.245.239/api/generate');
    $bot_name = get_option('zalgo_bot_name', 'Zalgo Assistant');
    ?>

    <audio id="notification-sound" src="https://ik.imagekit.io/8ds5n7ihs/notification.mp3" preload="auto"></audio>

    <div id="user-info-overlay"> 
        <div class="modal-card">
            <span class="material-icons modal-close">close</span>
            <h2>Welcome</h2>
            <p>Enter your details to chat with <?php echo esc_html($bot_name); ?>.</p>
            <form id="user-info-form">
                <div class="form-group">
                    <label>Name</label>
                    <input type="text" id="name-input" placeholder="Your Name" required>
                </div>
                <div class="form-group">
                    <label>Email (Optional)</label>
                    <input type="email" id="email-input" placeholder="you@company.com">
                </div>
                <div class="privacy-row">
                    <input type="checkbox" id="privacy-consent-checkbox" required>
                    <label for="privacy-consent-checkbox">I agree to the <a href="#">Privacy Policy</a>.</label>
                </div>
                <button type="submit" class="start-btn">Start Chatting</button>
            </form>
        </div>
    </div>

    <div id="chat-widget-wrapper">
        <main class="chatbot-container" id="main-chatbot-container">
            <div class="header">
                <div class="header-content">
                    <div class="avatar"><img src="https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png" alt="AI"></div> 
                    <div class="header-text">
                        <h1><?php echo esc_html($bot_name); ?></h1>
                        <div class="status"><div class="status-dot"></div> Online</div>
                    </div>
                </div>
                <button class="header-close-btn material-icons" id="header-close-btn">expand_more</button>
            </div>
            <div id="chat-content"></div>
            <div class="chat-input-area">
                <div class="input-wrapper">
                    <textarea id="prompt-input" placeholder="Type your message..." rows="1" disabled></textarea>
                    <button id="send-btn" disabled><span class="material-icons">send</span></button>
                </div>
            </div>
        </main>

        <button class="chat-icon-button bouncing" id="chat-toggle-button">
            <img src="https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png" alt="Robot Icon" class="robot-icon">
            <span class="material-icons close-icon">close</span>
        </button>
    </div>

    <link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        /* Extracting only the variables and chatbot/modal CSS from your file */
        :root {
            --primary-gradient: linear-gradient(135deg, #0a192f 0%, #112240 100%);
            --accent-color: #64ffda;
            --user-bubble: #5a26a5;
            --ai-bg: #ffffff;
            --icon-size: 70px;
        }
        #chat-widget-wrapper { position: fixed; bottom: 25px; right: 25px; z-index: 99999; }
        /* ... [All other CSS classes like .modal-card, .chatbot-container from your HTML] ... */
         /* --- 1. Variables & Reset --- */
        :root {
            /* Palette */
            --primary-gradient: linear-gradient(135deg, #0a192f 0%, #112240 100%);
            --accent-color: #64ffda;
            --accent-glow: rgba(100, 255, 218, 0.15);
            --user-bubble: #5a26a5;
            --user-text: #ffffff;
            --ai-bg: #ffffff;
            --ai-text: #1e293b;
            --bg-overlay: rgba(10, 15, 47, 0.65);
            
            /* Dimensions */
            --icon-size: 70px;
            
            /* Effects */
            --shadow-soft: 0 10px 30px -10px rgba(2, 12, 27, 0.3);
            --shadow-float: 0 20px 40px -10px rgba(0, 0, 0, 0.4);
        }

        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
        
        body { 
            font-family: 'Open Sans', sans-serif; 
            margin: 0; padding: 0; 
            background: transparent;
        }

        h1, h2, h3, h4, h5, h6 {
            font-family: 'Montserrat', sans-serif;
        }

        /* --- 2. Floating Action Button --- */
        #chat-widget-wrapper {
            position: fixed;
            bottom: 25px;
            right: 25px;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            pointer-events: none; /* Let clicks pass through wrapper area */
        }
        
        /* Enable pointer events on children */
        #chat-widget-wrapper > * {
            pointer-events: auto;
        }

        .chat-icon-button {
            width: var(--icon-size);
            height: var(--icon-size);
            border-radius: 50%;
            background: var(--primary-gradient);
            border: 2px solid var(--accent-color);
            cursor: pointer;
            box-shadow: var(--shadow-float);
            padding: 0;
            position: relative;
            overflow: hidden;
            transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
            z-index: 10000;
        }

        .chat-icon-button.bouncing {
            animation: bounce 2s infinite;
        }

        @keyframes bounce {
            0%, 20%, 50%, 80%, 100% {transform: translateY(0);}
            40% {transform: translateY(-15px);}
            60% {transform: translateY(-8px);}
        }

        .chat-icon-button:hover { transform: scale(1.1); }
        .chat-icon-button:active { transform: scale(0.95); }

        .chat-icon-button img {
            width: 100%; height: 100%; object-fit: cover;
        }

        .chat-icon-button .close-icon {
            display: none;
            position: absolute;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%);
            color: var(--accent-color);
            font-size: 32px;
        }

        .chat-icon-button.is-open .robot-icon { opacity: 0; }
        .chat-icon-button.is-open .close-icon { display: block; animation: rotateIn 0.3s ease; }
        
        @keyframes rotateIn { from {transform: translate(-50%, -50%) rotate(-90deg);} to {transform: translate(-50%, -50%) rotate(0deg);} }

        /* --- 3. Main Chat Container --- */
        .chatbot-container {
            width: 380px;
            height: 600px;
            max-height: 80vh;
            background-color: #f0f2f5;
            border-radius: 20px;
            box-shadow: var(--shadow-soft);
            overflow: hidden;
            display: flex;
            flex-direction: column;
            position: absolute;
            bottom: calc(var(--icon-size) + 15px);
            right: 0;
            opacity: 0;
            transform: translateY(20px) scale(0.95);
            pointer-events: none;
            transform-origin: bottom right;
            transition: all 0.4s cubic-bezier(0.19, 1, 0.22, 1);
        }

        .chatbot-container.is-open {
            opacity: 1;
            transform: translateY(0) scale(1);
            pointer-events: auto;
        }

        /* --- 4. Header --- */
        .header {
            background: var(--primary-gradient);
            padding: 15px 20px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            color: white;
            box-shadow: 0 4px 15px rgba(0,0,0,0.1);
        }

        .header-content { display: flex; align-items: center; gap: 12px; }
        
        .header .avatar {
            width: 42px; height: 42px;
            border-radius: 50%;
            border: 2px solid var(--accent-color);
            overflow: hidden;
            background: white;
        }
        
        .header .avatar img { width: 100%; height: 100%; object-fit: cover; }
        
        .header-text h1 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: 0.5px; }
        
        .header .status {
            font-size: 12px;
            color: var(--accent-color);
            display: flex; align-items: center; gap: 6px;
            margin-top: 2px;
        }
        
        .status-dot {
            width: 8px; height: 8px;
            background-color: var(--accent-color);
            border-radius: 50%;
            box-shadow: 0 0 10px var(--accent-color);
            animation: pulse 2s infinite;
        }

        @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }

        /* Close Button in Header */
        .header-close-btn {
            background: none;
            border: none;
            color: rgba(255,255,255,0.7);
            cursor: pointer;
            padding: 5px;
            transition: color 0.2s;
        }
        .header-close-btn:hover { color: white; }

        /* --- 5. Chat Area --- */
        #chat-content {
            flex-grow: 1;
            padding: 20px;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 15px;
            background: #f8f9fa;
            scroll-behavior: smooth;
        }

        /* Messages */
        .message-row { display: flex; gap: 10px; align-items: flex-end; opacity: 0; animation: slideUp 0.3s forwards; }
        @keyframes slideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

        .message-row.user { justify-content: flex-end; }
        
        .message-avatar {
            width: 28px; height: 28px; border-radius: 50%; overflow: hidden; flex-shrink: 0;
            box-shadow: 0 2px 5px rgba(0,0,0,0.1);
        }
        
        .message-avatar img { width: 100%; height: 100%; object-fit: cover; }

        .message-bubble-wrapper { max-width: 75%; display: flex; flex-direction: column; }
        .message-row.user .message-bubble-wrapper { align-items: flex-end; }
        
        .message-bubble {
            padding: 12px 16px;
            border-radius: 18px;
            font-size: 14px;
            line-height: 1.5;
            position: relative;
            word-wrap: break-word;
            box-shadow: 0 2px 5px rgba(0,0,0,0.05);
        }

        .message-row.ai .message-bubble {
            background: var(--ai-bg);
            color: var(--ai-text);
            border-bottom-left-radius: 4px;
        }
        
        .message-row.user .message-bubble {
            background: var(--user-bubble);
            color: var(--user-text);
            border-bottom-right-radius: 4px;
        }

        .message-row.user .message-bubble a { color: #fff; text-decoration: underline; }

        .message-meta {
            font-size: 10px; color: #94a3b8; margin-top: 4px; display: flex; align-items: center; gap: 4px;
        }
        .message-row.user .message-meta { justify-content: flex-end; }

        /* Typing Indicator */
        .typing-dots { display: flex; gap: 4px; padding: 5px 0; }
        .typing-dots span {
            width: 6px; height: 6px; background: #888; border-radius: 50%;
            animation: bounce-dots 1.4s infinite ease-in-out both;
        }
        .typing-dots span:nth-child(1) { animation-delay: -0.32s; }
        .typing-dots span:nth-child(2) { animation-delay: -0.16s; }
        @keyframes bounce-dots { 0%, 80%, 100% { transform: scale(0); } 40% { transform: scale(1); } }

        /* --- 6. Input Area --- */
        .chat-input-area {
            background: white;
            padding: 15px;
            border-top: 1px solid #eee;
        }

        #suggested-actions {
            display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px;
            scrollbar-width: none;
        }
        #suggested-actions::-webkit-scrollbar { display: none; }

        .action-btn {
            background: white; border: 1px solid #e2e8f0; border-radius: 20px;
            padding: 6px 12px; font-size: 12px; color: #64748b; white-space: nowrap;
            cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 5px;
        }
        .action-btn:hover { background: #f1f5f9; border-color: #cbd5e1; transform: translateY(-1px); }

        .input-wrapper {
            display: flex; align-items: center;
            background: #f1f5f9; border-radius: 25px;
            padding: 5px 15px; border: 1px solid transparent;
            transition: border-color 0.3s;
        }
        .input-wrapper:focus-within { border-color: var(--user-bubble); background: white; }

        #prompt-input {
            flex-grow: 1; background: transparent; border: none; outline: none;
            padding: 10px 0; font-family: inherit; font-size: 14px;
            resize: none; max-height: 100px;
        }

        #send-btn {
            background: none; border: none; cursor: pointer; color: var(--user-bubble);
            padding: 8px; border-radius: 50%; transition: background 0.2s;
            display: flex; align-items: center; justify-content: center;
        }
        #send-btn:hover { background: rgba(90, 38, 165, 0.1); }
        #send-btn:disabled { color: #cbd5e1; cursor: not-allowed; }

        /* --- 7. Modal (Data Collection) --- */
        #user-info-overlay {
            position: fixed; inset: 0;
            background: rgba(15, 23, 42, 0.8);
            backdrop-filter: blur(8px);
            z-index: 10001;
            display: flex; justify-content: center; align-items: center;
            opacity: 0; pointer-events: none; transition: opacity 0.3s;
        }
        #user-info-overlay.active { opacity: 1; pointer-events: auto; }

        .modal-card {
            background: var(--primary-gradient);
            width: 90%; max-width: 400px; padding: 30px;
            border-radius: 20px; border: 1px solid rgba(255,255,255,0.1);
            color: white; position: relative;
            transform: translateY(20px); transition: transform 0.3s;
        }
        #user-info-overlay.active .modal-card { transform: translateY(0); }

        .modal-card h2 { text-align: center; color: var(--accent-color); margin-top: 0; }
        .modal-card p { text-align: center; color: #94a3b8; font-size: 14px; margin-bottom: 25px; }

        .form-group label { display: block; font-size: 12px; margin-bottom: 5px; color: var(--accent-color); }
        .form-group input {
            width: 100%; padding: 12px; border-radius: 8px; border: 1px solid rgba(100,255,218,0.2);
            background: rgba(2, 12, 27, 0.5); color: white; margin-bottom: 15px; outline: none;
        }
        .form-group input:focus { border-color: var(--accent-color); }

        .privacy-row { display: flex; gap: 10px; font-size: 12px; color: #94a3b8; line-height: 1.4; margin-bottom: 20px; }
        .privacy-row a { color: var(--accent-color); }
        
        .start-btn {
            width: 100%; padding: 14px; border-radius: 10px; border: none;
            background: var(--accent-color); color: #0a192f; font-weight: 700;
            cursor: pointer; transition: transform 0.2s;
        }
        .start-btn:hover { transform: translateY(-2px); box-shadow: 0 5px 15px rgba(100,255,218,0.4); }

        .modal-close {
            position: absolute; top: 15px; right: 15px; color: white; cursor: pointer; font-size: 24px;
        }

        /* --- 8. MOBILE RESPONSIVENESS --- */
        @media (max-width: 480px) {
            #chat-widget-wrapper {
                /* FIX: Position wrapper precisely instead of full width to ensure clicks register */
                bottom: 20px;
                right: 20px;
                width: auto; 
                height: auto;
                align-items: flex-end;
            }

            .chat-icon-button {
                /* FIX: Remove fixed positioning on mobile so it stays within the clickable wrapper */
                position: relative;
                bottom: auto;
                right: auto;
                touch-action: manipulation; /* Improves touch response */
            }

            .chatbot-container {
                position: fixed;
                bottom: 0 !important;
                right: 0 !important;
                width: 100vw !important;
                /* FIX: Use 100dvh for proper mobile height including address bar */
                height: 100dvh !important; 
                max-height: 100dvh !important;
                border-radius: 0;
                z-index: 10002;
                transform-origin: bottom center;
            }

            .chatbot-container.is-open {
                transform: translateY(0);
            }

            /* Hide launcher when open on mobile to avoid obstruction */
            .chatbot-container.is-open ~ .chat-icon-button {
                display: none;
            }

            .header { padding-top: 15px; }
            
            /* Ensure close button is visible on mobile */
            .header-close-btn { display: block; }
        }
        
        .hidden { display: none !important; }

        /* Site Backgrounds */
        .hero-bg {
            background-image: linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)), url('https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80');
            background-size: cover;
            background-position: center;
        }
        .founder-bg {
            background-image: linear-gradient(to right, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.7) 100%), url('https://images.unsplash.com/photo-1552664730-d307ca884978?ixlib=rb-4.0.3&auto=format&fit=crop&w=1920&q=80');
            background-size: cover;
            background-position: center;
        }
    </style>

    <script>
        const ZALGO_API_URL = "<?php echo esc_js($api_url); ?>";
        const BOT_NAME = "<?php echo esc_js($bot_name); ?>";
        // Paste your JavaScript logic here, but change:
        // fetch('http://13.60.245.239/api/generate' ...
        // TO:
        // fetch(ZALGO_API_URL ...
        // --- 1. CONFIGURATION & STATE ---
        const NAME_KEY = 'chatbotUserName';
        const EMAIL_KEY = 'chatbotUserEmail';
        const ACTIVE_KEY = 'chatbotIsActive';
        const CONSENT_KEY = 'chatbotPrivacyConsent';

        let userName = localStorage.getItem(NAME_KEY) || ''; 
        let userEmail = localStorage.getItem(EMAIL_KEY) || '';
        let isChatActive = localStorage.getItem(ACTIVE_KEY) === 'true'; 
        let isChatOpen = false;
        let chatHistory = []; // STORES CONVERSATION CONTEXT
        let cachedLocation = null; // CACHE LOCATION

        // --- 2. ELEMENTS ---
        const els = {
            chatContent: document.getElementById('chat-content'),
            promptInput: document.getElementById('prompt-input'),
            sendButton: document.getElementById('send-btn'),
            suggestedButtons: document.querySelectorAll('.action-btn'),
            container: document.getElementById('main-chatbot-container'),
            toggleBtn: document.getElementById('chat-toggle-button'),
            overlay: document.getElementById('user-info-overlay'),
            form: document.getElementById('user-info-form'),
            modalClose: document.querySelector('.modal-close'),
            headerClose: document.getElementById('header-close-btn'), 
            nameInput: document.getElementById('name-input'),
            emailInput: document.getElementById('email-input'),
            consent: document.getElementById('privacy-consent-checkbox'),
            audio: document.getElementById('notification-sound')
        };

        // --- 3. UTILITY FUNCTIONS ---
        function getCurrentTime() {
            return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
        }
        // Initialize timestamps on static messages
        document.querySelectorAll('.time-stamp').forEach(el => el.innerText = getCurrentTime());

        function scrollToBottom() {
            if (els.chatContent) els.chatContent.scrollTop = els.chatContent.scrollHeight;
        }

        function playSound() {
            if(els.audio) {
                els.audio.currentTime = 0;
                els.audio.play().catch(() => {});
            }
        }

        // --- 4. CORE LOGIC ---
        function activateChatSession(name) {
            isChatActive = true;
            localStorage.setItem(ACTIVE_KEY, 'true');
            els.promptInput.disabled = false;
            els.sendButton.disabled = false;

            const initialBubble = document.querySelector('.message-row.ai .message-bubble');
            if(initialBubble) initialBubble.innerHTML = `Welcome back, <b>${name}</b>! How can I help you today?`;
            hideModal();
        }

        function toggleChatbot() {
            isChatOpen = !isChatOpen;
            els.toggleBtn.classList.remove('bouncing');

            if (isChatOpen) {
                els.container.classList.add('is-open');
                els.toggleBtn.classList.add('is-open');
                if (!isChatActive) {
                    if (userName && localStorage.getItem(CONSENT_KEY) === 'true') {
                        activateChatSession(userName);
                    } else {
                        showModal();
                    }
                }
                setTimeout(scrollToBottom, 300);
            } else {
                els.container.classList.remove('is-open');
                els.toggleBtn.classList.remove('is-open');
                hideModal();
            }
        }

        function showModal() {
            if (els.nameInput) els.nameInput.value = userName;
            if (els.emailInput) els.emailInput.value = userEmail;
            els.overlay.classList.add('active');
        }

        function hideModal() {
            els.overlay.classList.remove('active');
        }

        // --- 5. MESSAGE HANDLING ---
        function createMessage(text, sender, imageUrl = null) {
            const messageRow = document.createElement('div');
            messageRow.classList.add('message-row', sender);
            
            const robotImg = 'https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png';
            const userImg = 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y';

            let avatar = `<div class="message-avatar"><img src="${sender === 'user' ? userImg : robotImg}" alt="Avatar"></div>`;
            let content = text || '';
            let media = '';

            if (sender === 'loading') {
                content = `<div class="typing-dots"><span></span><span></span><span></span></div>`;
            } else if (sender === 'ai' && imageUrl) {
                media = `<img src="${imageUrl}" style="max-width:100%; border-radius:8px; margin-bottom:8px;">`;
            }

            // Linkify URLs for AI messages
            if (sender === 'ai' && text) {
                content = content.replace(/(\b(https?|ftp|file):\/\/[-A-Z0-9+&@#\/%?=~_|!:,.;]*[-A-Z0-9+&@#\/%=~_|])/ig, 
                    "<a href='$1' target='_blank'>$1</a>");
            }

            const html = `
                ${sender === 'ai' || sender === 'loading' || sender === 'error' ? avatar : ''}
                <div class="message-bubble-wrapper">
                    <div class="message-bubble">${media}${content}</div>
                    <div class="message-meta">
                        <span>${getCurrentTime()}</span>
                        ${sender === 'user' ? '<span class="material-icons" style="font-size:12px;">done_all</span>' : ''}
                    </div>
                </div>
                ${sender === 'user' ? avatar : ''}
            `;

            messageRow.innerHTML = html;
            els.chatContent.appendChild(messageRow);
            scrollToBottom();
            return messageRow;
        }

        // --- CRITICAL UPDATE: FORCE LOCATION FETCH EVERY TIME ---
        async function getLiveLocation() {
            // Check cache first
            if (cachedLocation) return cachedLocation;

            return new Promise((resolve, reject) => {
                if (!navigator.geolocation) {
                    console.log("Geolocation not supported by this browser.");
                    resolve(null); 
                    return;
                }
                // Timeout after 3 seconds so chat doesn't hang
                navigator.geolocation.getCurrentPosition(
                    (pos) => {
                        // Store in cache
                        cachedLocation = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
                        resolve(cachedLocation);
                    },
                    (err) => { 
                        console.log("Geo error/denied:", err); 
                        resolve(null); 
                    }, 
                    { timeout: 3000 } 
                );
            });
        }

        async function sendPrompt(prompt) {
            if (!isChatActive) { if(!isChatOpen) toggleChatbot(); showModal(); return; }
            if (!prompt) return;

            // 1. Show User Message
            createMessage(prompt, 'user');
            
            // 2. Add to History
            chatHistory.push({ role: 'user', content: prompt });

            const loadingRow = createMessage(null, 'loading');
            
            // --- 3. FETCH LOCATION (WAIT FOR IT) ---
            console.log("Acquiring location...");
            const loc = await getLiveLocation();
            console.log("Location result:", loc);

            try {
                const res = await fetch('http://13.60.245.239/api/generate', { 
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: prompt,
                        userName: userName,
                        userEmail: userEmail,
                        history: chatHistory, // SEND HISTORY for Memory
                        timestamp: new Date().toISOString(),
                        // Send location fields (null if not found)
                        latitude: loc ? loc.latitude : null,
                        longitude: loc ? loc.longitude : null
                    })
                });

                const data = await res.json();
                
                loadingRow.remove();
                
                if (!res.ok) throw new Error(data.error || 'Server error');
                
                // 4. Show AI Message
                createMessage(data.text, 'ai', data.image_url);
                
                // 5. Add to History
                chatHistory.push({ role: 'assistant', content: data.text });
                
                playSound();

            } catch (error) {
                loadingRow.remove();
                const errRow = createMessage(`Error: ${error.message}`, 'error');
                errRow.querySelector('.message-bubble').style.color = 'red';
            }
        }

        // --- 6. EVENT LISTENERS ---
        document.addEventListener('DOMContentLoaded', () => {
            // Restore session if exists
            if (userName && isChatActive) {
                const welcomeMsg = document.querySelector('.message-row.ai .message-bubble');
                if(welcomeMsg) welcomeMsg.innerHTML = `Welcome back, <b>${userName}</b>!`;
                els.promptInput.disabled = false;
                els.sendButton.disabled = false;
            }

            // Toggles
            if(els.toggleBtn) els.toggleBtn.addEventListener('click', toggleChatbot);
            if(els.modalClose) els.modalClose.addEventListener('click', hideModal);
            if(els.headerClose) els.headerClose.addEventListener('click', toggleChatbot);

            // Form Submit
            if(els.form) {
                els.form.addEventListener('submit', (e) => {
                    e.preventDefault();
                    if (!els.consent.checked) { alert("Please accept privacy policy."); return; }
                    
                    userName = els.nameInput.value.trim();
                    userEmail = els.emailInput.value.trim();
                    
                    localStorage.setItem(NAME_KEY, userName);
                    localStorage.setItem(EMAIL_KEY, userEmail);
                    localStorage.setItem(CONSENT_KEY, 'true');
                    
                    activateChatSession(userName);
                });
            }

            // Input Handling
            if(els.promptInput) {
                els.promptInput.addEventListener('input', function() {
                    this.style.height = 'auto';
                    this.style.height = (this.scrollHeight) + 'px';
                });
                els.promptInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        els.sendButton.click();
                    }
                });
            }

            // Send Button
            if(els.sendButton) {
                els.sendButton.addEventListener('click', () => {
                    const txt = els.promptInput.value.trim();
                    if(txt) {
                        sendPrompt(txt);
                        els.promptInput.value = '';
                        els.promptInput.style.height = 'auto';
                    }
                });
            }

            // Suggested Actions
            els.suggestedButtons.forEach(btn => {
                btn.addEventListener('click', () => sendPrompt(btn.getAttribute('data-action')));
            });
            
            scrollToBottom();
        });
    </script>
    <?php
}