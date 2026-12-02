import { useState } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/react";
import "./App.css";
import BottomNav from "./components/BottomNav";
import BrainIcon from "./components/BrainIcon";
import HomeScreen from "./screens/HomeScreen";
import BrainDump from "./screens/BrainDump";

function App() {
  // ============================================================
  // State — which screen is showing
  // ============================================================
  const [activeScreen, setActiveScreen] = useState("Home");

  const onNavigate = (screen) => {
    setActiveScreen(screen);
  };

  // ============================================================
  // Render — logged-out visitors see a welcome page, logged-in
  // users see the real app. Think of <Show when="signed-in"> / <Show when="signed-out"> as
  // two doors: <Show> opens only the one that matches who you are.
  // ============================================================
  return (
    <div className="App">
      <Show when="signed-out">
        <div className="auth-landing">
          <div className="auth-card">
            <BrainIcon width={150} />
            <h1 className="auth-title">Brain Vomit</h1>
            <p className="auth-tagline">Dump every thought. Let AI sort the chaos.</p>

            {/* Quick reasons to sign up */}
            <ul className="auth-features">
              <li>✨ AI sorts each thought into a category, priority, and deadline</li>
              <li>⏰ Live countdowns and a clickable calendar</li>
              <li>🔒 Your brain is private to your account</li>
            </ul>

            <div className="auth-buttons">
              <SignUpButton mode="modal">
                <button className="primary-btn">Create Account</button>
              </SignUpButton>
              <SignInButton mode="modal">
                <button>Sign In</button>
              </SignInButton>
            </div>
          </div>
        </div>
      </Show>

      <Show when="signed-in">
        {/* Profile / sign-out menu, top right */}
        <div className="user-menu">
          <UserButton />
        </div>
        {activeScreen === "Home" ? <HomeScreen /> : <BrainDump />}
        <BottomNav activeScreen={activeScreen} onNavigate={onNavigate} />
      </Show>
    </div>
  );
}

export default App;
