import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import UserSetupModal from "./UserSetupModal";

function Auth() {
  const [loading, setLoading] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('Auth state changed:', event, session);
      if (session?.user) {
        setUser(session.user);
        const checkProfile = async () => {
          const { data, error } = await supabase
            .from("profiles")
            .select("username, location")
            .eq("id", session.user.id)
            .single();
          if (error || !data?.username || !data?.location) {
            setShowSetup(true);
          }
        };
        checkProfile();
      } else {
        setUser(null);
        setShowSetup(false);
      }
    });

    // Initial check
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        const { data, error } = await supabase
          .from("profiles")
          .select("username, location")
          .eq("id", session.user.id)
          .single();
        if (error || !data?.username || !data?.location) {
          setShowSetup(true);
        }
      }
    };
    checkSession();

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleLogin = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          scopes: "profile email https://www.googleapis.com/auth/userinfo.profile",
          redirectTo: import.meta.env.VITE_SUPABASE_CALLBACK_URL,
          clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          prompt: 'select_account', // Forces account selection
        },
      });
      if (error) {
        console.error("Login error:", error.message);
      }
    } catch (err) {
      console.error("Login error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hero is-fullheight has-background-grey-lighter">
      <div className="hero-body">
        <div className="container has-text-centered">
          <div className="box">
            <h2 className="title is-2">Welcome to TradeApp</h2>
            {!user ? (
              <button
                onClick={handleLogin}
                disabled={loading}
                className="button is-danger is-large"
              >
                {loading ? "Redirecting…" : "Login with Google"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {user && showSetup && (
        <UserSetupModal
          user={user}
          onComplete={() => setShowSetup(false)}
        />
      )}
    </div>
  );
}

export default Auth;