(function() {
    // --- 1. CONFIGURATION ---
    const scriptTag = document.currentScript;
    const USER_KEY = scriptTag.getAttribute('data-key'); 
    // This automatically points to your server (localhost or domain)
    const API_URL = new URL('/internal/log-interaction', scriptTag.src).href;
    const GENERATE_URL = new URL('/api/generate', scriptTag.src).href; // Assumes your python server is proxying or handling this

    // Keys for LocalStorage (Remember user)
    const STORAGE = {
        NAME: 'zalgo_userName',
        EMAIL: 'zalgo_userEmail',
        CONSENT: 'zalgo_consent'
    };

    // --- 2. INJECT STYLES (The "Bioage" Look) ---
    const style = document.createElement('style');
    style.innerHTML = `
        /* Font & Reset */
        @import url('https://fonts.googleapis.com/icon?family=Material+Icons');
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600&family=Open+Sans:wght@400;600&display=swap');
        
        #zalgo-widget-root { position: fixed; bottom: 25px; right: 25px; z-index: 99999; font-family: 'Open Sans', sans-serif; }
        #zalgo-widget-root * { box-sizing: border-box; }

        /* Floating Button */
        .zalgo-toggle-btn {
            width: 70px; height: 70px; border-radius: 50%;
            background: linear-gradient(135deg, #0a192f 0%, #112240 100%);
            border: 2px solid #64ffda; cursor: pointer;
            box-shadow: 0 10px 25px rgba(0,0,0,0.4);
            display: flex; align-items: center; justify-content: center;
            transition: transform 0.3s;
        }
        .zalgo-toggle-btn:hover { transform: scale(1.1); }
        .zalgo-toggle-btn img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
        
        /* Chat Container */
        .zalgo-container {
            width: 380px; height: 600px; max-height: 80vh;
            background: #f0f2f5; border-radius: 20px;
            box-shadow: 0 20px 50px rgba(0,0,0,0.3);
            position: absolute; bottom: 85px; right: 0;
            display: none; flex-direction: column; overflow: hidden;
            animation: slideUp 0.3s cubic-bezier(0.2, 1, 0.2, 1);
        }
        .zalgo-container.open { display: flex; }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }

        /* Header */
        .zalgo-header {
            background: linear-gradient(135deg, #0a192f 0%, #112240 100%);
            padding: 15px 20px; color: white; display: flex; justify-content: space-between; align-items: center;
        }
        .zalgo-header h1 { font-family: 'Montserrat', sans-serif; font-size: 16px; margin: 0; }
        .zalgo-status { font-size: 11px; color: #64ffda; display: flex; align-items: center; gap: 5px; }
        .zalgo-status-dot { width: 8px; height: 8px; background: #64ffda; border-radius: 50%; animation: pulse 2s infinite; }

        /* Chat Area */
        .zalgo-messages { flex: 1; padding: 20px; overflow-y: auto; background: #f8f9fa; display: flex; flex-direction: column; gap: 15px; }
        .zalgo-msg { display: flex; gap: 10px; max-width: 85%; }
        .zalgo-msg.user { align-self: flex-end; flex-direction: row-reverse; }
        .zalgo-bubble { padding: 12px 16px; border-radius: 18px; font-size: 14px; line-height: 1.5; box-shadow: 0 2px 5px rgba(0,0,0,0.05); }
        .zalgo-msg.ai .zalgo-bubble { background: white; color: #1e293b; border-bottom-left-radius: 4px; }
        .zalgo-msg.user .zalgo-bubble { background: #5a26a5; color: white; border-bottom-right-radius: 4px; }
        .zalgo-avatar { width: 28px; height: 28px; border-radius: 50%; overflow: hidden; flex-shrink: 0; border: 1px solid #ddd; }

        /* Input Area */
        .zalgo-input-area { padding: 15px; background: white; border-top: 1px solid #eee; display: flex; gap: 10px; }
        .zalgo-input { flex: 1; padding: 10px 15px; border: 1px solid #e2e8f0; border-radius: 25px; outline: none; transition: border 0.3s; }
        .zalgo-input:focus { border-color: #5a26a5; }
        .zalgo-send { background: none; border: none; color: #5a26a5; cursor: pointer; padding: 8px; }
        
        /* Modal Overlay (Data Collection) */
        .zalgo-modal-overlay {
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(15, 23, 42, 0.8); backdrop-filter: blur(5px);
            z-index: 100000; display: none; justify-content: center; align-items: center;
        }
        .zalgo-modal {
            background: linear-gradient(135deg, #0a192f 0%, #112240 100%);
            width: 90%; max-width: 350px; padding: 30px; border-radius: 20px;
            color: white; border: 1px solid rgba(100,255,218,0.2); text-align: center;
        }
        .zalgo-modal input {
            width: 100%; padding: 12px; margin: 10px 0; border-radius: 8px; border: 1px solid rgba(100,255,218,0.2);
            background: rgba(2, 12, 27, 0.5); color: white; outline: none;
        }
        .zalgo-btn {
            width: 100%; padding: 12px; background: #64ffda; color: #0a192f; border: none;
            border-radius: 8px; font-weight: bold; cursor: pointer; margin-top: 10px;
        }
        
        @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.5; } 100% { opacity: 1; } }
        
        /* Mobile */
        @media (max-width: 480px) {
            .zalgo-container { width: 100%; height: 100%; bottom: 0; right: 0; border-radius: 0; }
        }
    `;
    document.head.appendChild(style);

    // --- 3. HTML STRUCTURE ---
    const root = document.createElement('div');
    root.id = 'zalgo-widget-root';
    root.innerHTML = `
        <div class="zalgo-container" id="zalgo-chat">
            <div class="zalgo-header">
                <div>
                    <h1>Assistant</h1>
                    <div class="zalgo-status"><div class="zalgo-status-dot"></div> Online</div>
                </div>
                <button id="zalgo-close" style="background:none;border:none;color:white;cursor:pointer;">
                    <span class="material-icons">expand_more</span>
                </button>
            </div>
            <div class="zalgo-messages" id="zalgo-messages">
                <div class="zalgo-msg ai">
                    <img src="https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png" class="zalgo-avatar">
                    <div class="zalgo-bubble">Hello! Click the button below to get started.</div>
                </div>
            </div>
            <div class="zalgo-input-area">
                <input type="text" id="zalgo-input" class="zalgo-input" placeholder="Type a message..." disabled>
                <button id="zalgo-send" class="zalgo-send" disabled><span class="material-icons">send</span></button>
            </div>
        </div>

        <button class="zalgo-toggle-btn" id="zalgo-toggle">
            <img src="https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png" id="zalgo-icon">
            <span class="material-icons" id="zalgo-close-icon" style="display:none; color:#64ffda; font-size:32px;">close</span>
        </button>

        <div class="zalgo-modal-overlay" id="zalgo-modal">
            <div class="zalgo-modal">
                <h2 style="color:#64ffda; margin-top:0;">Welcome</h2>
                <p style="color:#94a3b8; font-size:13px; margin-bottom:20px;">Please introduce yourself to start chatting.</p>
                <input type="text" id="zalgo-name" placeholder="Your Name" required>
                <input type="email" id="zalgo-email" placeholder="Email (Optional)">
                <div style="text-align:left; font-size:11px; color:#94a3b8; margin: 15px 0;">
                    <input type="checkbox" id="zalgo-consent"> I agree to the Privacy Policy.
                </div>
                <button class="zalgo-btn" id="zalgo-start">Start Chatting</button>
            </div>
        </div>
    `;
    document.body.appendChild(root);

    // --- 4. LOGIC & EVENT LISTENERS ---
    const els = {
        chat: document.getElementById('zalgo-chat'),
        toggle: document.getElementById('zalgo-toggle'),
        icon: document.getElementById('zalgo-icon'),
        closeIcon: document.getElementById('zalgo-close-icon'),
        modal: document.getElementById('zalgo-modal'),
        input: document.getElementById('zalgo-input'),
        send: document.getElementById('zalgo-send'),
        msgs: document.getElementById('zalgo-messages'),
        name: document.getElementById('zalgo-name'),
        email: document.getElementById('zalgo-email'),
        consent: document.getElementById('zalgo-consent'),
        startBtn: document.getElementById('zalgo-start'),
        closeHeader: document.getElementById('zalgo-close')
    };

    let isOpen = false;
    let user = {
        name: localStorage.getItem(STORAGE.NAME),
        email: localStorage.getItem(STORAGE.EMAIL),
        consent: localStorage.getItem(STORAGE.CONSENT)
    };

    // Initialize: Check if user already exists
    if (user.name && user.consent) {
        enableChat();
    }

    // Toggle Chat
    function toggleChat() {
        isOpen = !isOpen;
        els.chat.classList.toggle('open', isOpen);
        els.icon.style.display = isOpen ? 'none' : 'block';
        els.closeIcon.style.display = isOpen ? 'block' : 'none';

        if (isOpen && (!user.name || !user.consent)) {
            els.modal.style.display = 'flex'; // Show Modal
        }
    }

    els.toggle.addEventListener('click', toggleChat);
    els.closeHeader.addEventListener('click', toggleChat);

    // Handle Modal Submit
    els.startBtn.addEventListener('click', () => {
        if (!els.name.value || !els.consent.checked) {
            alert("Please enter your name and accept the privacy policy.");
            return;
        }
        user.name = els.name.value;
        user.email = els.email.value;
        user.consent = true;

        localStorage.setItem(STORAGE.NAME, user.name);
        localStorage.setItem(STORAGE.EMAIL, user.email);
        localStorage.setItem(STORAGE.CONSENT, 'true');

        els.modal.style.display = 'none';
        enableChat();
        addMsg("ai", `Welcome, <b>${user.name}</b>! How can I help you?`);
    });

    function enableChat() {
        els.input.disabled = false;
        els.send.disabled = false;
    }

    function addMsg(role, text) {
        const div = document.createElement('div');
        div.className = `zalgo-msg ${role}`;
        div.innerHTML = `
            ${role === 'ai' ? '<img src="https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png" class="zalgo-avatar">' : ''}
            <div class="zalgo-bubble">${text}</div>
        `;
        els.msgs.appendChild(div);
        els.msgs.scrollTop = els.msgs.scrollHeight;
    }

    // --- 5. SEND MESSAGE + GET LOCATION ---
    async function handleSend() {
        const text = els.input.value.trim();
        if (!text) return;

        addMsg('user', text);
        els.input.value = '';
        
        // Show typing indicator...
        const loadingId = Date.now();
        addMsg('ai', `<span id="${loadingId}">...</span>`);

        // Fetch Location (Silent or Ask)
        let location = null;
        try {
            location = await new Promise((resolve) => {
                navigator.geolocation.getCurrentPosition(
                    (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
                    () => resolve(null), // If denied, continue without loc
                    { timeout: 4000 }
                );
            });
        } catch (e) { console.log('Loc error', e); }

        // Send to Backend
        // NOTE: This assumes you have a route that handles this
        try {
            // If you are using your python backend directly, replace API_URL with that
            // But since this is a plugin, it usually hits your Node server first
            
            // For now, let's simulate the request structure you need:
             const response = await fetch(GENERATE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: text,
                    userKey: USER_KEY,
                    userName: user.name,
                    userEmail: user.email,
                    latitude: location ? location.lat : null,
                    longitude: location ? location.lon : null
                })
            });
            
            const data = await response.json();
            document.getElementById(loadingId).parentElement.parentElement.remove(); // Remove loading
            addMsg('ai', data.text || "Sorry, I couldn't process that.");

        } catch (err) {
            document.getElementById(loadingId).innerText = "Error connecting to server.";
        }
    }

    els.send.addEventListener('click', handleSend);
    els.input.addEventListener('keypress', (e) => { if(e.key === 'Enter') handleSend(); });

})();