
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  updateDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


const firebaseConfig = {
  apiKey: "AIzaSyC0jGuc728c_ZqgpQLV1VjxlpXLurOl8WE",
  authDomain: "hannan-live-chat-8911a.firebaseapp.com",
  projectId: "hannan-live-chat-8911a",
  storageBucket: "hannan-live-chat-8911a.firebasestorage.app",
  messagingSenderId: "1071991013433",
  appId: "1:1071991013433:web:efe710ff824483e564cde8"
};


// Separate visitor app, so Admin login remains separate
const chatApp = initializeApp(firebaseConfig, "HannanChatVisitor");
const auth = getAuth(chatApp);
const db = getFirestore(chatApp);

let currentUser = null;
let conversationId = localStorage.getItem("hannanChatConversation");
let messageListener = null;


// Chat design

const chatStyle = document.createElement("style");

chatStyle.textContent = `
#hannanChatButton {
  position:fixed;
  right:22px;
  bottom:22px;
  width:62px;
  height:62px;
  border:0;
  border-radius:50%;
  background:#087f5b;
  color:white;
  font-size:27px;
  cursor:pointer;
  z-index:999999;
  box-shadow:0 5px 20px #0005;
}

#hannanChatBox {
  position:fixed;
  right:22px;
  bottom:95px;
  width:350px;
  max-width:calc(100vw - 30px);
  height:480px;
  max-height:calc(100vh - 120px);
  background:#fff;
  color:#172033;
  border-radius:15px;
  box-shadow:0 5px 30px #0005;
  overflow:hidden;
  display:none;
  flex-direction:column;
  z-index:999999;
  font-family:Arial,sans-serif;
  text-align:left;
}

#hannanChatBox.open {
  display:flex;
}

#hannanChatHeader {
  background:#087f5b;
  color:white;
  padding:15px;
  display:flex;
  align-items:center;
  justify-content:space-between;
}

#hannanChatHeader strong {
  font-size:16px;
}

#hannanChatHeader small {
  display:block;
  margin-top:4px;
  font-size:11px;
}

#hannanChatClose {
  border:0;
  background:transparent;
  color:white;
  font-size:25px;
  cursor:pointer;
}

#hannanChatStart {
  padding:15px;
}

#hannanChatStart h3 {
  color:#172033;
  font-size:18px;
  margin-top:5px;
}

#hannanChatBox input,
#hannanChatBox textarea {
  width:100%;
  padding:12px;
  border:1px solid #d5dce5;
  border-radius:8px;
  margin:7px 0;
  font-size:14px;
  box-sizing:border-box;
  color:#172033;
  background:white;
}

#hannanChatBox textarea {
  resize:none;
  height:65px;
}

#hannanChatBox button {
  font-family:Arial,sans-serif;
}

#hannanChatStart button,
#hannanChatSend {
  width:100%;
  padding:12px;
  border:0;
  border-radius:8px;
  background:#087f5b;
  color:white;
  font-weight:bold;
  cursor:pointer;
}

#hannanChatMessages {
  flex:1;
  overflow-y:auto;
  padding:12px;
  background:#f5f7fa;
  display:none;
}

.hannanChatMessage {
  max-width:85%;
  padding:10px 13px;
  border-radius:12px;
  margin:8px 0;
  overflow-wrap:anywhere;
  font-size:14px;
  line-height:1.5;
}

.hannanVisitorMessage {
  background:#dcefe8;
  margin-right:auto;
}

.hannanAdminMessage {
  background:#dce8ff;
  margin-left:auto;
}

.hannanChatMessage small {
  display:block;
  margin-top:5px;
  color:#64748b;
  font-size:10px;
}

#hannanChatForm {
  display:none;
  padding:10px;
  border-top:1px solid #eee;
  background:white;
}

#hannanChatStatus {
  color:#64748b;
  font-size:12px;
  margin:8px 0;
}

@media(max-width:430px) {
  #hannanChatButton {
    right:15px;
    bottom:15px;
  }

  #hannanChatBox {
    right:15px;
    bottom:88px;
  }
}
`;

document.head.appendChild(chatStyle);


// Add chat interface to website

const chatHTML = `
<button id="hannanChatButton" aria-label="Open chat">💬</button>

<div id="hannanChatBox">

  <div id="hannanChatHeader">
    <div>
      <strong>Hannan Support</strong>
      <small>We are here to help</small>
    </div>
    <button id="hannanChatClose" aria-label="Close chat">×</button>
  </div>

  <div id="hannanChatStart">
    <h3>Start a conversation</h3>
    <input
      id="hannanVisitorName"
      type="text"
      maxlength="60"
      placeholder="Your name"
    >
    <button id="hannanStartChat">Start Chat</button>
    <p id="hannanChatStatus"></p>
  </div>

  <div id="hannanChatMessages"></div>

  <div id="hannanChatForm">
    <textarea
      id="hannanVisitorMessage"
      maxlength="2000"
      placeholder="Type your message..."
    ></textarea>
    <button id="hannanChatSend">Send Message</button>
  </div>

</div>
`;

document.body.insertAdjacentHTML("beforeend", chatHTML);


const getElement = id => document.getElementById(id);

function chatStatus(message) {
  getElement("hannanChatStatus").textContent = message;
}


// Open and close chat

getElement("hannanChatButton").addEventListener("click", () => {
  getElement("hannanChatBox").classList.toggle("open");
});

getElement("hannanChatClose").addEventListener("click", () => {
  getElement("hannanChatBox").classList.remove("open");
});


// Visitor login

async function visitorLogin() {

  if (auth.currentUser && auth.currentUser.isAnonymous) {
    currentUser = auth.currentUser;
    return currentUser;
  }

  const result = await signInAnonymously(auth);

  currentUser = result.user;

  return currentUser;
}


// Start conversation

getElement("hannanStartChat").addEventListener("click", async () => {

  const name = getElement("hannanVisitorName").value.trim();

  if (!name) {
    chatStatus("Please enter your name.");
    return;
  }

  const startButton = getElement("hannanStartChat");
  startButton.disabled = true;

  chatStatus("Connecting...");

  try {

    const user = await visitorLogin();

    if (conversationId) {

      const oldConversation = await getDoc(
        doc(db, "conversations", conversationId)
      );

      if (
        oldConversation.exists() &&
        oldConversation.data().visitorUid === user.uid
      ) {

        localStorage.setItem("hannanVisitorName", name);

        openVisitorChat();
        return;
      }
    }

    const newConversation = await addDoc(
      collection(db, "conversations"),
      {
        visitorUid: user.uid,
        visitorName: name,
        status: "open",
        lastMessage: "Conversation started",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    conversationId = newConversation.id;

    localStorage.setItem(
      "hannanChatConversation",
      conversationId
    );

    localStorage.setItem("hannanVisitorName", name);

    openVisitorChat();

  } catch (error) {

    console.error("Chat connection error:", error);

    chatStatus("Unable to connect. Please try again.");

  } finally {

    startButton.disabled = false;

  }

});


// Open conversation and receive real time messages

function openVisitorChat() {

  getElement("hannanChatStart").style.display = "none";
  getElement("hannanChatMessages").style.display = "block";
  getElement("hannanChatForm").style.display = "block";

  if (messageListener) {
    messageListener();
  }

  const messagesRef = collection(
    db,
    "conversations",
    conversationId,
    "messages"
  );

  const messagesQuery = query(
    messagesRef,
    orderBy("createdAt", "asc")
  );

  messageListener = onSnapshot(
    messagesQuery,
    snapshot => {

      const container = getElement("hannanChatMessages");

      container.innerHTML = "";

      snapshot.forEach(messageDoc => {

        const data = messageDoc.data();

        const message = document.createElement("div");

        message.className =
          "hannanChatMessage " +
          (
            data.senderRole === "admin"
              ? "hannanAdminMessage"
              : "hannanVisitorMessage"
          );

        const content = document.createElement("div");
        content.textContent = String(data.text || "");

        const label = document.createElement("small");

        label.textContent =
          data.senderRole === "admin"
            ? "Support"
            : "You";

        message.append(content, label);

        container.appendChild(message);

      });

      container.scrollTop = container.scrollHeight;

    },
    error => {

      console.error("Message loading error:", error);

      chatStatus("Unable to load messages.");

    }
  );

}


// Send visitor message

getElement("hannanChatSend").addEventListener("click", async () => {

  const message = getElement("hannanVisitorMessage").value.trim();

  if (!message || !conversationId || !currentUser) {
    return;
  }

  const sendButton = getElement("hannanChatSend");

  sendButton.disabled = true;

  try {

    await addDoc(
      collection(db, "conversations", conversationId, "messages"),
      {
        text: message,
        senderUid: currentUser.uid,
        senderRole: "visitor",
        createdAt: serverTimestamp()
      }
    );

    await updateDoc(
      doc(db, "conversations", conversationId),
      {
        lastMessage: message,
        updatedAt: serverTimestamp()
      }
    );

    getElement("hannanVisitorMessage").value = "";

    chatStatus("");

  } catch (error) {

    console.error("Message sending error:", error);

    chatStatus("Message could not be sent. Please try again.");

  } finally {

    sendButton.disabled = false;

  }

});
