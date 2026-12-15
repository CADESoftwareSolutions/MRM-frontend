import React from "react";
import { API_URL } from "../../src/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { LogOut, Moon, Sun, User } from "lucide-react";
import { useRouter } from "next/router";
import { useAtom } from "jotai";
import { userProfileAtom } from "@/atoms/userProfileAtom";
import { themeAtom, pageHeaderAtom } from "@/atoms/NavigationAtom";
import { useQueryClient } from "@tanstack/react-query";
import { Z_INDEX } from "@/lib/zIndex";

type DashboardHeaderProps = {
  sidebarWidth: number;
  /** Set while the next page loads: its menu name, or "" when it isn't in the menu. */
  loadingTitle?: string | null;
};

const DashboardHeader: React.FC<DashboardHeaderProps> = ({ sidebarWidth, loadingTitle }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [userProfile, setUserProfile] = useAtom(userProfileAtom);
  const [theme, setTheme] = useAtom(themeAtom);
  const [currentPageHeader] = useAtom(pageHeaderAtom);
  const isLight = theme === "light";
  // The subtitle line holds the title where most pages will put it, so it doesn't shift on arrival.
  const pageHeader =
    loadingTitle == null ? currentPageHeader : { title: loadingTitle, subtitle: "Loading…" };

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/logout`, {
        method: "GET",
        credentials: "include",
      });
    } finally {
      // Leave the dashboard before clearing: clearing while DashboardLayout is mounted refetches
      // /profile, and its 401 handler's push to /login would override this one.
      await router.push("/");
      queryClient.clear();
      setUserProfile(null);
    }
  };

  return (
    <header
      className="fixed flex items-center justify-between px-6 backdrop-blur-lg border-b"
      style={{
        zIndex: Z_INDEX.header,
        width: `calc(100% - ${sidebarWidth}px)`,
        left: `${sidebarWidth}px`,
        height: 64,
        top: 0,
        background: isLight
          ? "linear-gradient(90deg, #e8e0f5 0%, #ede8f7 100%)"
          : "linear-gradient(90deg, #2d1b4e 0%, #1e1e3f 100%)",
        borderColor: isLight
          ? "rgb(167 139 250 / 0.25)"
          : "rgb(167 139 250 / 0.3)",
        boxShadow: isLight ? "0 2px 12px 0 rgb(139 92 246 / 0.12)" : undefined,
      }}
    >
      {pageHeader.title ? (
        <div>
          <p
            className={`text-lg font-semibold leading-tight ${isLight ? "text-gray-900" : "text-white"}`}
          >
            {pageHeader.title}
          </p>
          {pageHeader.subtitle && (
            <p
              className={`text-xs font-medium leading-tight ${isLight ? "text-gray-700" : "text-white/85"}`}
            >
              {pageHeader.subtitle}
            </p>
          )}
        </div>
      ) : (
        <div />
      )}

      <div className="flex items-center gap-1">
        <button
          onClick={() => setTheme(isLight ? "dark" : "light")}
          className={`p-2 rounded-md transition-colors cursor-pointer ${isLight ? "text-purple-700/60 hover:text-purple-900 hover:bg-purple-200/50" : "text-white/50 hover:text-white hover:bg-white/10"}`}
        >
          {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <div
              className={`cursor-pointer flex items-center gap-1 px-2 py-1.5 rounded-lg transition-colors ${isLight ? "hover:bg-purple-200/50" : "hover:bg-white/10"}`}
            >
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-purple-600 text-white">
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            style={{ zIndex: Z_INDEX.headerMenu }}
            className={`w-48 border ${isLight ? "bg-white border-purple-200" : "bg-[#1a1a2e] border-purple-300/20"}`}
          >
            <DropdownMenuItem
              onClick={handleLogout}
              className={`cursor-pointer px-4 py-3 text-sm ${isLight ? "text-purple-900/80 hover:text-purple-900 hover:bg-purple-100 focus:bg-purple-100 focus:text-purple-900" : "text-white/80 hover:text-white hover:bg-purple-500/20 focus:bg-purple-500/20 focus:text-white"}`}
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};

export default DashboardHeader;
