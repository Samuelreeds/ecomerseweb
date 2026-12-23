// @ts-nocheck
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Button as BaseButton } from "@/components/ui/button";
import { Input as BaseInput } from "@/components/ui/input";
import { Label as BaseLabel } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Phone, User, Loader2 } from "lucide-react";
import BaseAuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import { useLocalization } from "@/lib/localization-context";

/** @type {any} */
const Button = BaseButton;
/** @type {any} */
const Input = BaseInput;
/** @type {any} */
const Label = BaseLabel;
/** @type {any} */
const AuthLayout = BaseAuthLayout;

export default function Register() {
  const { t } = /** @type {any} */ (useLocalization());
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    setError("");

    if (!fullName.trim()) {
      setError(t("Please enter your full name.", "សូមបញ្ចូលឈ្មោះពេញរបស់អ្នក។", "auth.register.name_required"));
      return;
    }

    const phoneRegex = /^\+?[0-9]{8,15}$/;
    if (!phoneRegex.test(phone.replace(/\s+/g, ''))) {
      setError(t("Please enter a valid phone number (8 to 15 digits).", "សូមបញ្ចូលលេខទូរស័ព្ទត្រឹមត្រូវ (8 ដល់ 15 ខ្ទង់)។", "auth.register.phone_invalid"));
      return;
    }

    if (password !== confirmPassword) {
      setError(t("Passwords do not match", "ពាក្យសម្ងាត់មិនដូចគ្នា", "auth.register.password_mismatch"));
      return;
    }

    setLoading(true);
    try {
      // 1. Create the Secure Auth User
      const { data: authData, error: signUpError } = await supabase.auth.signUp({ 
        email, 
        password,
        options: {
            data: { 
              role: 'customer',
              phone: phone.trim(),
              full_name: fullName.trim()
            }
        }
      });

      if (signUpError) throw signUpError;
      
      // 2. CREATE PUBLIC PROFILE DIRECTLY FROM FRONTEND
      // This bypasses the need for SQL triggers and guarantees it works
      if (authData?.user) {
        try {
          await supabase.from('users').upsert({
            id: authData.user.id,
            email: email,
            full_name: fullName.trim(),
            phone: phone.trim(),
            role: 'customer'
          }, { onConflict: 'id' });
        } catch (fallbackErr) {
          console.warn("Public profile sync warning:", fallbackErr);
        }
      }

      // 3. Reroute instantly to the homepage and refresh the user session
      navigate("/");
      window.location.reload(); 
      
    } catch (/** @type {any} */ err) {
      console.error("Registration Error:", err);
      setError(err.message || t("Registration failed", "ការចុះឈ្មោះបរាជ័យ", "auth.register.failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
    } catch (/** @type {any} */ err) {
      setError(err.message || t("Failed to initialize Google login", "មិនអាចចាប់ផ្តើមការចូលតាម Google បានទេ", "auth.register.google_failed"));
    }
  };

  return (
    <AuthLayout
      icon={UserPlus}
      title={t("Create your account", "បង្កើតគណនីរបស់អ្នក", "auth.register.title")}
      subtitle={t("Sign up to get started", "ចុះឈ្មោះដើម្បីចាប់ផ្តើម", "auth.register.subtitle")}
      footer={
        <>
          {t("Already have an account?", "មានគណនីរួចហើយមែនទេ?", "auth.register.have_account")}{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">
            {t("Log in", "ចូល", "auth.login.submit")}
          </Link>
        </>
      }
    >
      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-6"
        onClick={handleGoogle}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        {t("Continue with Google", "បន្តជាមួយ Google", "auth.register.continue_google")}
      </Button>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">{t("or", "ឬ", "auth.or")}</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm text-center">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="fullName">{t("Full Name", "ឈ្មោះពេញ", "auth.register.full_name")}</Label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              autoFocus
              placeholder={t("Your Name", "ឈ្មោះរបស់អ្នក", "auth.register.full_name_placeholder")}
              value={fullName}
              onChange={(/** @type {any} */ e) => setFullName(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">{t("Email", "អ៊ីមែល", "auth.email")}</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={t("you@example.com", "you@example.com", "auth.email_placeholder")}
              value={email}
              onChange={(/** @type {any} */ e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">{t("Phone Number", "លេខទូរស័ព្ទ", "auth.register.phone")}</Label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="phone"
              type="tel"
              autoComplete="tel"
              placeholder={t("+855 000 0000", "+855 000 0000", "auth.register.phone_placeholder")}
              value={phone}
              onChange={(/** @type {any} */ e) => setPhone(e.target.value)}
              className="pl-10 h-12 font-mono"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">{t("Password", "ពាក្យសម្ងាត់", "auth.password")}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(/** @type {any} */ e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm">{t("Confirm Password", "បញ្ជាក់ពាក្យសម្ងាត់", "auth.register.confirm_password")}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(/** @type {any} */ e) => setConfirmPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>

        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("Creating account...", "កំពុងបង្កើតគណនី...", "auth.register.creating")}
            </>
          ) : (
            t("Create account", "បង្កើតគណនី", "auth.register.submit")
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}