import { useAuthStore } from "@/store/auth-store";

export function auth(){
    return useAuthStore.getState();
}