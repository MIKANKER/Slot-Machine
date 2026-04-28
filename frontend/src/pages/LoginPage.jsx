import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import TopBar from "../components/TopBar.jsx";
import Button from "../components/Button.jsx";
import Input from "../components/Input.jsx";
import { useAuth } from "../state/AuthContext.jsx";

export default function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await auth.login({ email, password });
      navigate("/boards");
    } catch (e2) {
      setError(e2?.response?.data?.error?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <TopBar />
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6">
          <div className="text-lg font-semibold">Login</div>
          <div className="mt-1 text-sm text-slate-400">Welcome back.</div>
          <form className="mt-6 space-y-3" onSubmit={onSubmit}>
            <Input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input
              placeholder="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {error ? <div className="text-sm text-rose-400">{error}</div> : null}
            <Button disabled={loading} className="w-full">
              {loading ? "..." : "Login"}
            </Button>
          </form>
          <div className="mt-4 text-sm text-slate-400">
            No account?{" "}
            <Link className="text-sky-400 hover:underline" to="/register">
              Register
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

