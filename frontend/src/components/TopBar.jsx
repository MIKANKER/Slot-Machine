import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext.jsx";
import NotificationsBell from "./notifications/NotificationsBell.jsx";
import Button from "./Button.jsx";

export default function TopBar() {
  const auth = useAuth();
  const navigate = useNavigate();

  return (
    <div className="sticky top-0 z-40 border-b border-slate-900 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/boards" className="text-sm font-semibold tracking-wide">
          TrelloLite
        </Link>
        {auth.isAuthed ? (
          <div className="flex items-center gap-2">
            <NotificationsBell />
            <div className="hidden text-sm text-slate-300 sm:block">{auth.user?.email}</div>
            <Button
              variant="ghost"
              onClick={() => {
                auth.logout();
                navigate("/login");
              }}
            >
              Logout
            </Button>
          </div>
        ) : (
          <div className="text-sm text-slate-400">Sign in</div>
        )}
      </div>
    </div>
  );
}
