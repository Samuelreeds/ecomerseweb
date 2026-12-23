import React, { createContext, useState, useContext, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

const AuthContext = createContext();

/**
 * Creates the signed-in user's profile row when it is missing (older accounts, or a sign-up
 * whose profile was never written). Uses the "insert your own profile" policy. Never throws.
 * @param {any} authUser  supabase auth user
 * @param {{ full_name?: string, phone?: string }} [extra]
 */
export async function ensureProfile(authUser, extra = {}) {
  if (!authUser?.id || !authUser.email) return null;
  const meta = authUser.user_metadata || {};
  const { error } = await supabase.from('profiles').upsert({
    id: authUser.id,
    email: authUser.email,
    full_name: extra.full_name || meta.full_name || null,
    phone: extra.phone || meta.phone || null,
    b2b_role: null,
  }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) console.warn('Could not create the account profile:', error.message);
  return error ? null : true;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(/** @type {any} */ (null));
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  
  // Kept for backward compatibility so other components don't crash
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null); 
  
  const [authError, setAuthError] = useState(/** @type {any} */ (null));
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    checkUserAuth();

    // Set up a listener for when the user logs in/out in other tabs
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          await checkUserAuth();
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
          setIsAuthenticated(false);
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Maintained to avoid breaking components expecting this function
  const checkAppState = async () => {
    await checkUserAuth();
  };

  const checkUserAuth = async () => {
    try {
      setIsLoadingAuth(true);
      setAuthError(null);

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) throw sessionError;

      if (session?.user) {
        // Fetch extended profile data (roles, full name, etc.); create it if the account has none
        const loadProfile = () => supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
        let { data: profile } = await loadProfile();
        if (!profile && await ensureProfile(session.user)) {
          ({ data: profile } = await loadProfile());
        }

        // Wholesale application, status and tier (release 10). Null when there is none,
        // or when the database function is not there yet.
        let wholesale = null;
        if (profile?.b2b_company_id) {
          const { data: w, error: wError } = await supabase.rpc('my_wholesale');
          if (!wError) wholesale = w || null;
        }

        setUser({ ...session.user, ...profile, wholesale });
        setIsAuthenticated(true);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
      
      setIsLoadingAuth(false);
      setAuthChecked(true);
    } catch (error) {
      console.error('User auth check failed:', error);
      setUser(null);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      setAuthChecked(true);
      setAuthError({
        type: 'auth_required',
        message: 'Authentication required'
      });
    }
  };

  const logout = async (shouldRedirect = true) => {
    await supabase.auth.signOut();
    setUser(null);
    setIsAuthenticated(false);
    
    if (shouldRedirect) {
      window.location.href = '/login';
    }
  };

  const navigateToLogin = () => {
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated, 
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};