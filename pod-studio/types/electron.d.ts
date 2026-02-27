export interface IElectronAPI {
    runPython: (script: string, args?: string[]) => Promise<{ success: boolean; output: string; error?: string }>;
}

declare global {
    interface Window {
        electron: IElectronAPI;
    }
}
