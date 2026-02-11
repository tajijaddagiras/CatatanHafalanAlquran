"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
    onAuthStateChanged,
    User,
    signOut,
    GoogleAuthProvider,
    signInWithPopup,
    signInWithEmailAndPassword
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { UserRole } from "@/types";

interface AuthContextType {
    user: User | null;
    userProfile: any | null;
    userRole: UserRole | null;
    loading: boolean;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    userProfile: null,
    userRole: null,
    loading: true,
    logout: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [userProfile, setUserProfile] = useState<any | null>(null);
    const [userRole, setUserRole] = useState<UserRole | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            setLoading(true); // Ensure loading is true when state changes
            if (user) {
                setUser(user);
                // Fetch user role and profile from Firestore
                const fetchUserData = async (uid: string, retryCount = 0): Promise<void> => {
                    try {
                        const userDoc = await getDoc(doc(db, "users", uid));
                        if (userDoc.exists()) {
                            const data = userDoc.data();
                            setUserRole(data.role as UserRole);
                            setUserProfile(data);
                        } else if (retryCount < 3) {
                            // Race condition during registration: wait 1s and try again
                            await new Promise(resolve => setTimeout(resolve, 1000));
                            return fetchUserData(uid, retryCount + 1);
                        }
                    } catch (error) {
                        console.error("Error fetching user data:", error);
                    }
                };

                await fetchUserData(user.uid);
            } else {
                setUser(null);
                setUserProfile(null);
                setUserRole(null);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const logout = async () => {
        try {
            await signOut(auth);
            router.push('/login');
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    return (
        <AuthContext.Provider value={{ user, userProfile, userRole, loading, logout }}>
            {children}
        </AuthContext.Provider>
    );
};
