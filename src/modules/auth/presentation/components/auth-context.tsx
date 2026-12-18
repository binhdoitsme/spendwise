"use client";

import { registerSessionExpiredHandler } from "@/lib/api-client";
import { UserBasicDto } from "@/modules/users/application/dto/dtos.types";
import { useRouter } from "next/navigation";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

interface AuthContextProps {
  user?: UserBasicDto;
  setUser: (user?: UserBasicDto) => void;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider = ({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser?: UserBasicDto;
}) => {
  const [user, setUser] = useState<UserBasicDto | undefined>(initialUser);
  const router = useRouter();

  // A failed token refresh means the session is over: clear the user and
  // go to sign-in. The offline cache is deliberately kept.
  useEffect(() => {
    registerSessionExpiredHandler(() => {
      setUser(undefined);
      router.push("/auth/sign-in");
    });
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = (): AuthContextProps => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
