export interface AuthUser {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface AuthSharedProps {
    [key: string]: unknown;
    name?: string;
    status?: string | null;
    auth?: {
        user: AuthUser | null;
    };
}
