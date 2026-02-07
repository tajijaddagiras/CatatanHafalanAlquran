import * as admin from "firebase-admin";

const firebaseAdminConfig = {
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
};

const getAdminApp = () => {
    if (admin.apps.length > 0) return admin.apps[0]!;

    console.log("Initializing Firebase Admin SDK (Lazy)...");

    if (!firebaseAdminConfig.privateKey || !firebaseAdminConfig.clientEmail) {
        console.warn("Firebase Admin keys are missing! Check FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in .env");
        return admin.initializeApp({
            projectId: firebaseAdminConfig.projectId,
        });
    }

    try {
        return admin.initializeApp({
            credential: admin.credential.cert(firebaseAdminConfig as any),
        });
    } catch (error) {
        console.error("Critical error failed to initialize Firebase Admin:", error);
        throw error;
    }
};

export const adminAuth = {
    deleteUser: async (uid: string) => {
        const app = getAdminApp();
        return admin.auth(app as any).deleteUser(uid);
    }
};

export const adminDb = {
    doc: (collection: string, id: string) => {
        const app = getAdminApp();
        return admin.firestore(app as any).doc(`${collection}/${id}`);
    }
};
