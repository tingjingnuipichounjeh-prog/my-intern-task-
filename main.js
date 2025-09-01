const { app, BrowserWindow, ipcMain, Notification, dialog } = require('electron');
const path = require('path');
const axios = require('axios');
const fs = require('fs');
const os = require('os');

// App configuration
const APP_CONFIG = {
    name: 'Website Monitoring',
    version: '1.0.0',
    dataFolder: path.join(os.homedir(), '.website-monitoring'),
    historyFile: path.join(os.homedir(), '.website-monitoring', 'history.json')
};

// Ensure data directory exists
function ensureDataDirectory() {
    try {
        if (!fs.existsSync(APP_CONFIG.dataFolder)) {
            fs.mkdirSync(APP_CONFIG.dataFolder, { recursive: true });
            console.log(`Created data directory: ${APP_CONFIG.dataFolder}`);
        }
    } catch (error) {
        console.error('Error creating data directory:', error);
    }
}

let mainWindow;

// Create the main application window
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        icon: path.join(__dirname, 'icon.png'),
        show: false, // Don't show until ready-to-show
        backgroundColor: '#f8f9fa'
    });

    // Load the index.html file
    mainWindow.loadFile('index.html');

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Open DevTools in development
    if (process.env.NODE_ENV === 'development') {
        mainWindow.webContents.openDevTools();
    }
}

// Initialize the application
app.whenReady().then(() => {
    // Ensure data directory exists
    ensureDataDirectory();
    
    // Create the main window
    createWindow();

    // Handle macOS app activation
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

// Quit the app when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Check website status
ipcMain.handle('check-website', async (event, url) => {
    console.log(`Checking website: ${url}`);
    
    try {
        // Set timeout to 10 seconds
        const response = await axios.get(url, {
            timeout: 10000,
            validateStatus: function (status) {
                // Consider any status less than 500 as UP (even 404s)
                return status < 500;
            }
        });
        
        // Log the response status
        console.log(`Website ${url} responded with status: ${response.status}`);
        
        // Show notification
        new Notification({ 
            title: 'Website Status', 
            body: `${url} is UP (Status: ${response.status})`,
            icon: path.join(__dirname, 'icon.png')
        }).show();
        
        return { url, status: 'UP' };
    } catch (error) {
        // Log the error
        console.error(`Error checking ${url}:`, error.message);
        
        // Determine error type
        let errorMessage = 'Connection failed';
        if (error.code) {
            errorMessage = `Error: ${error.code}`;
        } else if (error.response && error.response.status) {
            errorMessage = `Status: ${error.response.status}`;
        }
        
        // Show notification
        new Notification({ 
            title: 'Website Status', 
            body: `${url} is DOWN (${errorMessage})`,
            icon: path.join(__dirname, 'icon.png')
        }).show();
        
        return { url, status: 'DOWN' };
    }
});

// Save monitoring history
ipcMain.handle('save-history', async (event, history) => {
    try {
        fs.writeFileSync(APP_CONFIG.historyFile, JSON.stringify(history, null, 2));
        return { success: true };
    } catch (error) {
        console.error('Error saving history:', error);
        return { success: false, error: error.message };
    }
});

// Load monitoring history
ipcMain.handle('load-history', async (event) => {
    try {
        if (fs.existsSync(APP_CONFIG.historyFile)) {
            const data = fs.readFileSync(APP_CONFIG.historyFile, 'utf8');
            return { success: true, data: JSON.parse(data) };
        }
        return { success: true, data: [] };
    } catch (error) {
        console.error('Error loading history:', error);
        return { success: false, error: error.message, data: [] };
    }
});

