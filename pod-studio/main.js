/**
 * Nova Logic Studio — Electron main process
 *
 * Server strategy (best of both worlds):
 *   1. If port 3001 is already up (LaunchAgent dev server) → connect immediately
 *   2. If packaged and no server → start bundled .next/standalone server
 *   3. If dev mode and no server → wait for it (LaunchAgent will bring it up)
 *
 * LaunchAgent handles: auto-start at login, KeepAlive, cron at 09:00 & 21:00
 * Electron handles: native window, themed UI, Python IPC
 */

const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const http = require('http')

const PORT = 3001
const SERVER_URL = `http://localhost:${PORT}`

let nextProcess = null

// ── Server detection ──────────────────────────────────────────────────────────

function checkServerRunning(callback) {
    const req = http.get(SERVER_URL, (res) => {
        callback(res.statusCode < 500)
    })
    req.on('error', () => callback(false))
    req.setTimeout(600, () => { req.destroy(); callback(false) })
}

function waitForServer(callback) {
    const req = http.get(SERVER_URL, (res) => {
        if (res.statusCode < 500) {
            callback()
        } else {
            setTimeout(() => waitForServer(callback), 300)
        }
    })
    req.on('error', () => setTimeout(() => waitForServer(callback), 300))
}

// ── Window ────────────────────────────────────────────────────────────────────

function createWindow() {
    const win = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1024,
        minHeight: 700,
        titleBarStyle: 'hiddenInset',   // macOS native: traffic lights overlay content
        backgroundColor: '#0a0f1e',     // matches app dark background — no white flash
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        },
    })

    win.loadURL(SERVER_URL)

    // Open external links in the system browser, not inside Electron
    win.webContents.setWindowOpenHandler(({ url }) => {
        require('electron').shell.openExternal(url)
        return { action: 'deny' }
    })
}

// ── Startup ───────────────────────────────────────────────────────────────────

app.whenReady().then(() => {
    checkServerRunning((isRunning) => {
        if (isRunning) {
            // LaunchAgent (or dev server) already running — connect immediately
            console.log('[Nova] Server already up on port', PORT, '— connecting')
            createWindow()

        } else if (app.isPackaged) {
            // Production bundle: start the bundled standalone Next.js server
            const standaloneDir = path.join(__dirname, '.next', 'standalone')
            const serverPath = path.join(standaloneDir, 'server.js')

            console.log('[Nova] Starting bundled server:', serverPath)

            nextProcess = spawn(process.execPath, [serverPath], {
                cwd: standaloneDir,
                env: {
                    ...process.env,
                    NODE_ENV: 'production',
                    PORT: String(PORT),
                    HOSTNAME: 'localhost',
                    ELECTRON_RUN_AS_NODE: '1',
                },
            })

            nextProcess.stdout.on('data', (d) => console.log('[Next]', d.toString().trim()))
            nextProcess.stderr.on('data', (d) => console.error('[Next]', d.toString().trim()))
            nextProcess.on('error', (err) => console.error('[Nova] Failed to start server:', err))

            waitForServer(() => {
                console.log('[Nova] Server ready — opening window')
                createWindow()
            })

        } else {
            // Dev mode: LaunchAgent should bring the server up; wait for it
            console.log('[Nova] Dev mode — waiting for server on port', PORT)
            waitForServer(() => {
                console.log('[Nova] Server ready — opening window')
                createWindow()
            })
        }
    })

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

// ── Lifecycle ─────────────────────────────────────────────────────────────────

app.on('window-all-closed', () => {
    // Kill bundled server if WE started it; leave LaunchAgent server alone
    if (nextProcess) {
        nextProcess.kill()
        nextProcess = null
    }
    // macOS convention: keep app running in dock even with no windows
    if (process.platform !== 'darwin') app.quit()
})

app.on('quit', () => {
    if (nextProcess) {
        nextProcess.kill()
        nextProcess = null
    }
})

// ── IPC: Python scripts ───────────────────────────────────────────────────────

ipcMain.handle('run-python', async (event, { script, args = [] }) => {
    return new Promise((resolve) => {
        const toolsDir = path.join(__dirname, 'tools')
        const scriptPath = path.join(toolsDir, script)

        const proc = spawn('python3', [scriptPath, ...args], {
            cwd: toolsDir,
            env: { ...process.env },
        })

        let stdout = ''
        let stderr = ''

        proc.stdout.on('data', (d) => { stdout += d.toString() })
        proc.stderr.on('data', (d) => { stderr += d.toString() })

        proc.on('close', (code) => {
            resolve({ success: code === 0, output: stdout, error: stderr })
        })

        proc.on('error', (err) => {
            resolve({ success: false, output: '', error: err.message })
        })
    })
})
