import { useState } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/react";
import "./App.css";
import BottomNav from "./components/BottomNav";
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
          <h1 className="welcome">Brain Vomit 🧠</h1>
          <p>Dump every thought. Let AI sort the chaos.</p>
          <div className="auth-buttons">
            <SignInButton mode="modal">
              <button>Sign In</button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button>Create Account</button>
            </SignUpButton>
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
