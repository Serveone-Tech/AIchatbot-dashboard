(function() {
    console.log("Zalgo AI Plugin Loaded");

    // --- 1. CONFIGURATION ---
    const CONFIG = {
        nameKey: 'zalgo_userName',
        emailKey: 'zalgo_userEmail',
        activeKey: 'zalgo_isActive',
        apiEndpoint: 'http://localhost:5000/api/generate'
    };

    // --- 2. ASSETS ---
    function loadAsset(type, href) {
        if (type === 'css' && !document.querySelector(`link[href="${href}"]`)) {
            const link = document.createElement('link');
            link.rel = 'stylesheet'; link.href = href;
            document.head.appendChild(link);
        }
    }
    loadAsset('css', 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700&family=Open+Sans:wght@400;600&display=swap');
    loadAsset('css', 'https://fonts.googleapis.com/icon?family=Material+Icons');

    // --- 3. STYLES ---
    const style = document.createElement('style');
    style.innerHTML = `
        /* Root Wrapper to protect against global CSS */
        #zalgo-root {
            position: fixed !important;
            bottom: 0 !important;
            right: 0 !important;
            width: 0 !important;
            height: 0 !important;
            z-index: 2147483647 !important;
            font-family: 'Open Sans', sans-serif;
        }

        /* The Button */
        #z-toggle-btn {
            position: fixed !important;
            bottom: 20px !important;
            right: 20px !important;
            width: 65px !important;
            height: 65px !important;
            border-radius: 50% !important;
            background: linear-gradient(135deg, #0a192f 0%, #112240 100%) !important;
            border: 2px solid #64ffda !important;
            cursor: pointer !important;
            box-shadow: 0 10px 30px rgba(0,0,0,0.5) !important;
            z-index: 2147483647 !important; /* Max Z-Index */
            display: flex; align-items: center; justify-content: center;
            transition: transform 0.2s;
            pointer-events: auto !important; /* CRITICAL FIX FOR CLICKS */
        }
        #z-toggle-btn:hover { transform: scale(1.1); }
        
        .z-bounce { animation: zBounce 2s infinite; }
        @keyframes zBounce {
            0%, 20%, 50%, 80%, 100% {transform: translateY(0);}
            40% {transform: translateY(-12px);}
            60% {transform: translateY(-6px);}
        }

        #z-toggle-btn img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
        #z-toggle-btn .material-icons { position: absolute; color: #64ffda; font-size: 30px; opacity: 0; }
        
        #z-toggle-btn.open img { opacity: 0; }
        #z-toggle-btn.open .material-icons { opacity: 1; }

        /* The Chat Window */
        #z-container {
            position: fixed !important;
            bottom: 100px !important;
            right: 20px !important;
            width: 360px; height: 580px; max-height: 75vh;
            background: #f8f9fa; border-radius: 20px;
            box-shadow: 0 25px 50px rgba(0,0,0,0.3);
            display: flex; flex-direction: column; overflow: hidden;
            opacity: 0; pointer-events: none;
            transform: translateY(20px) scale(0.95);
            transition: all 0.3s ease;
            z-index: 2147483646 !important;
        }
        #z-container.active { opacity: 1; pointer-events: auto; transform: translateY(0) scale(1); }

        .z-header { background: #0a192f; padding: 15px; color: white; display: flex; justify-content: space-between; align-items: center; }
        .z-header h3 { margin: 0; font-size: 14px; font-weight: 700; font-family: 'Montserrat', sans-serif; }
        
        #z-messages { flex: 1; padding: 15px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
        .z-row { display: flex; gap: 8px; font-size: 13px; line-height: 1.4; max-width: 85%; }
        .z-row.ai { align-self: flex-start; }
        .z-row.user { align-self: flex-end; flex-direction: row-reverse; }
        .z-bubble { padding: 10px 14px; border-radius: 12px; background: white; color: #333; box-shadow: 0 2px 5px rgba(0,0,0,0.05); }
        .z-row.user .z-bubble { background: #5a26a5; color: white; }

        .z-input-area { padding: 10px; background: white; border-top: 1px solid #ddd; display: flex; gap: 8px; }
        #z-input { flex: 1; padding: 8px 12px; border-radius: 20px; border: 1px solid #eee; outline: none; }
        #z-send { background: none; border: none; color: #5a26a5; cursor: pointer; font-weight: bold; }

        /* User Info Modal */
        #z-modal {
            position: fixed; inset: 0; background: rgba(0,0,0,0.8);
            z-index: 2147483648 !important;
            display: flex; justify-content: center; align-items: center;
            opacity: 0; pointer-events: none; transition: opacity 0.3s;
        }
        #z-modal.active { opacity: 1; pointer-events: auto; }
        .z-card { background: #0a192f; padding: 30px; border-radius: 15px; border: 1px solid #64ffda; text-align: center; color: white; width: 90%; max-width: 320px; }
        .z-card input { width: 100%; padding: 10px; margin-bottom: 15px; background: rgba(255,255,255,0.1); border: 1px solid #334155; color: white; border-radius: 5px; }
        .z-card button { width: 100%; padding: 12px; background: #64ffda; color: #0a192f; border: none; font-weight: bold; cursor: pointer; border-radius: 5px; }
    `;
    document.head.appendChild(style);

    // --- 4. HTML STRUCTURE ---
    const root = document.createElement('div');
    root.id = 'zalgo-root';
    
    root.innerHTML = `
        <div id="z-container">
            <div class="z-header">
                <h3>Zalgo Assistant</h3>
                <span id="z-close-header" style="cursor:pointer;" class="material-icons">expand_more</span>
            </div>
            <div id="z-messages">
                <div class="z-row ai"><div class="z-bubble">Hello! Click to start.</div></div>
            </div>
            <div class="z-input-area">
                <input type="text" id="z-input" placeholder="Type..." disabled>
                <button id="z-send" disabled><span class="material-icons">send</span></button>
            </div>
        </div>

        <div id="z-toggle-btn" class="z-bounce">
            <img src="https://ik.imagekit.io/8ds5n7ihs/Gemini_Generated_Image_psd02dpsd02dpsd0.png">
            <span class="material-icons">close</span>
        </div>

        <div id="z-modal">
            <div class="z-card">
                <h3 style="margin-top:0; color:#64ffda">Welcome</h3>
                <p style="font-size:12px; color:#ccc; margin-bottom:20px">Please enter your details.</p>
                <form id="z-form">
                    <input type="text" id="z-name" placeholder="Name" required>
                    <input type="email" id="z-email" placeholder="Email" required>
                    <button type="submit">Start Chatting</button>
                </form>
            </div>
        </div>
    `;
    document.body.appendChild(root);

    // --- 5. LOGIC ---
    const ui = {
        btn: document.getElementById('z-toggle-btn'),
        box: document.getElementById('z-container'),
        modal: document.getElementById('z-modal'),
        form: document.getElementById('z-form'),
        name: document.getElementById('z-name'),
        email: document.getElementById('z-email'),
        input: document.getElementById('z-input'),
        send: document.getElementById('z-send'),
        msgs: document.getElementById('z-messages'),
        closeHeader: document.getElementById('z-close-header')
    };

    let isOpen = false;
    let user = {
        name: localStorage.getItem(CONFIG.nameKey),
        email: localStorage.getItem(CONFIG.emailKey),
        active: localStorage.getItem(CONFIG.activeKey) === 'true'
    };

    // Toggle Function
    function toggleChat() {
        console.log("Toggle Clicked"); // Debug Log
        isOpen = !isOpen;
        
        // Visual updates
        ui.btn.classList.remove('z-bounce');
        
        if (isOpen) {
            ui.btn.classList.add('open');
            ui.box.classList.add('active');
            
            // Logic: Check user
            if (!user.active || !user.name) {
                ui.modal.classList.add('active');
            } else {
                enableChat(user.name);
            }
        } else {
            ui.btn.classList.remove('open');
            ui.box.classList.remove('active');
            ui.modal.classList.remove('active');
        }
    }

    // Enable Chat Input
    function enableChat(name) {
        ui.input.disabled = false;
        ui.send.disabled = false;
        const first = document.querySelector('.z-row.ai .z-bubble');
        if(first) first.innerHTML = `Welcome back, <b>${name}</b>!`;
    }

    // --- 6. EVENT LISTENERS ---
    
    // Explicitly binding click to the DIV
    ui.btn.onclick = toggleChat;
    ui.closeHeader.onclick = toggleChat;

    // Form Submit
    ui.form.onsubmit = (e) => {
        e.preventDefault();
        const n = ui.name.value;
        const em = ui.email.value;
        if(n && em) {
            localStorage.setItem(CONFIG.nameKey, n);
            localStorage.setItem(CONFIG.emailKey, em);
            localStorage.setItem(CONFIG.activeKey, 'true');
            user = { name: n, email: em, active: true };
            ui.modal.classList.remove('active');
            enableChat(n);
        }
    };

    // Send Message
    async function sendMessage() {
        const text = ui.input.value.trim();
        if(!text) return;

        addMsg(text, 'user');
        ui.input.value = '';
        
        const loadId = addMsg('...', 'ai');

        try {
            const scriptTag = document.querySelector('script[data-key]');
            const key = scriptTag ? scriptTag.getAttribute('data-key') : 'DEMO';

            const res = await fetch(CONFIG.apiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: text, userKey: key, userName: user.name })
            });
            const data = await res.json();
            
            document.getElementById(loadId).remove();
            addMsg(data.text || "No response", 'ai');
        } catch(e) {
            console.error(e);
            document.getElementById(loadId).innerText = "Error";
        }
    }

    function addMsg(text, sender) {
        const d = document.createElement('div');
        d.className = `z-row ${sender}`;
        d.id = 'msg-' + Date.now();
        d.innerHTML = `<div class="z-bubble">${text}</div>`;
        ui.msgs.appendChild(d);
        ui.msgs.scrollTop = ui.msgs.scrollHeight;
        return d.id;
    }

    ui.send.onclick = sendMessage;
    ui.input.onkeypress = (e) => { if(e.key === 'Enter') sendMessage(); };

})();