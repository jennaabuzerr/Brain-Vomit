import { useState } from "react";
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from "@clerk/clerk-react";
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
  // users see the real app. Think of <SignedIn> / <SignedOut> as
  // two doors: Clerk opens only the one that matches who you are.
  // ============================================================
  return (
    <div className="App">
      <SignedOut>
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
      </SignedOut>

      <SignedIn>
        {/* Profile / sign-out menu, top right */}
        <div className="user-menu">
          <UserButton />
        </div>
        {activeScreen === "Home" ? <HomeScreen /> : <BrainDump />}
        <BottomNav activeScreen={activeScreen} onNavigate={onNavigate} />
      </SignedIn>
    </div>
  );
}

export default App;
