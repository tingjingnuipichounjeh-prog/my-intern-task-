// Global variables
let monitoringResults = [];
let activeFilter = 'all';
let monitoringInterval = null;
let statsData = {
    up: 0,
    down: 0,
    total: 0
};

// Auto-save timer
let saveTimer = null;

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize theme
    initTheme();
    
    // Initialize filter buttons
    initFilters();
    
    // Initialize form submission
    initMonitorForm();
    
    // Initialize clear button
    document.getElementById('clear-results').addEventListener('click', clearResults);
    
    // Load saved history
    loadSavedHistory();
});

// Theme initialization
function initTheme() {
    const themeToggle = document.getElementById('theme-toggle');
    const storedTheme = localStorage.getItem('theme');
    
    // Apply stored theme if available
    if (storedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    } else {
        themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
    }
    
    // Toggle theme on button click
    themeToggle.addEventListener('click', function() {
        document.body.classList.toggle('dark-mode');
        
        if (document.body.classList.contains('dark-mode')) {
            localStorage.setItem('theme', 'dark');
            themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
        } else {
            localStorage.setItem('theme', 'light');
            themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
        }
    });
}

// Filter initialization
function initFilters() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            // Remove active class from all buttons
            filterButtons.forEach(btn => btn.classList.remove('active'));
            
            // Add active class to clicked button
            this.classList.add('active');
            
            // Set active filter
            activeFilter = this.dataset.filter;
            
            // Render filtered results
            renderResults();
        });
    });
}

// Monitor form initialization
function initMonitorForm() {
    const monitorForm = document.getElementById('monitor-form');
    const urlInput = document.getElementById('url-input');
    const intervalSelect = document.getElementById('interval-select');
    
    monitorForm.addEventListener('submit', function(event) {
        event.preventDefault();
        
        const url = urlInput.value.trim();
        const interval = parseInt(intervalSelect.value, 10) * 1000; // Convert to milliseconds
        
        if (!url) {
            showNotification('Please enter a valid URL', 'error');
            shakeElement(urlInput);
            return;
        }
        
        // Clear any existing interval
        if (monitoringInterval) {
            clearInterval(monitoringInterval);
        }
        
        // Check immediately
        checkWebsite(url);
        
        // Set up interval checking if interval > 0
        if (interval > 0) {
            monitoringInterval = setInterval(() => checkWebsite(url), interval);
            showNotification(`Monitoring ${url} every ${interval/1000} seconds`, 'success');
        }
    });
}

// Check website status
function checkWebsite(url) {
    // Add http:// if not present
    if (!/^https?:\/\//i.test(url)) {
        url = 'http://' + url;
    }
    
    // Show loading state
    const submitButton = document.querySelector('.primary-btn');
    const originalButtonText = submitButton.innerHTML;
    submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Checking...';
    submitButton.disabled = true;
    
    window.monitorAPI.checkWebsite(url).then(result => {
        // Create result object
        const resultObj = {
            id: Date.now(),
            url: url,
            status: result.toLowerCase(),
            timestamp: new Date().toISOString()
        };
        
        // Add to results array
        monitoringResults.unshift(resultObj);
        
        // Update stats
        updateStats();
        
        // Render results
        renderResults();
        
        // Save history
        saveHistory();
        
        // Show notification
        showNotification(`${url} is ${result}`, result.toLowerCase());
        
        // Reset button
        submitButton.innerHTML = originalButtonText;
        submitButton.disabled = false;
    }).catch(error => {
        console.error('Error checking website:', error);
        showNotification('Error checking website. Please try again.', 'error');
        
        // Reset button
        submitButton.innerHTML = originalButtonText;
        submitButton.disabled = false;
    });
}

// Update statistics
function updateStats() {
    // Reset stats
    statsData.up = 0;
    statsData.down = 0;
    
    // Count statuses
    monitoringResults.forEach(result => {
        if (result.status === 'up') {
            statsData.up++;
        } else if (result.status === 'down') {
            statsData.down++;
        }
    });
    
    // Update total
    statsData.total = monitoringResults.length;
    
    // Update UI
    document.getElementById('stat-up').textContent = statsData.up;
    document.getElementById('stat-down').textContent = statsData.down;
    document.getElementById('stat-total').textContent = statsData.total;
}

// Render results based on active filter
function renderResults() {
    const resultsList = document.getElementById('results-list');
    const emptyState = document.getElementById('empty-state');
    
    // Clear current list
    resultsList.innerHTML = '';
    
    // Filter results
    const filteredResults = monitoringResults.filter(result => {
        if (activeFilter === 'all') return true;
        return result.status === activeFilter;
    });
    
    // Show empty state if no results
    if (filteredResults.length === 0) {
        emptyState.style.display = 'block';
        return;
    }
    
    // Hide empty state
    emptyState.style.display = 'none';
    
    // Render each result
    filteredResults.forEach(result => {
        const listItem = document.createElement('li');
        listItem.className = 'result-item';
        listItem.dataset.id = result.id;
        
        // Format time
        const timestamp = new Date(result.timestamp);
        const formattedTime = timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const formattedDate = timestamp.toLocaleDateString();
        
        // Create content
        listItem.innerHTML = `
            <div class="result-content">
                <span class="status-indicator ${result.status}"></span>
                <div>
                    <div class="result-url">${result.url}</div>
                    <div class="result-time">${formattedDate} ${formattedTime}</div>
                </div>
            </div>
            <div class="result-actions">
                <button class="action-btn check" title="Check again">
                    <i class="fas fa-sync-alt"></i>
                </button>
                <button class="action-btn delete" title="Remove">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `;
        
        // Add event listeners
        listItem.querySelector('.check').addEventListener('click', function() {
            checkWebsite(result.url);
        });
        
        listItem.querySelector('.delete').addEventListener('click', function() {
            removeResult(result.id);
        });
        
        resultsList.appendChild(listItem);
    });
}

// Remove a result
function removeResult(id) {
    monitoringResults = monitoringResults.filter(result => result.id !== id);
    updateStats();
    renderResults();
    saveHistory();
}

// Clear all results
function clearResults() {
    if (monitoringResults.length === 0) return;
    
    if (confirm('Are you sure you want to clear all monitoring results?')) {
        monitoringResults = [];
        updateStats();
        renderResults();
        saveHistory();
        showNotification('All monitoring results cleared', 'info');
    }
}

// Save monitoring history
function saveHistory() {
    // Clear any existing save timer
    if (saveTimer) {
        clearTimeout(saveTimer);
    }
    
    // Set a new timer to save after 1 second of inactivity
    saveTimer = setTimeout(() => {
        window.monitorAPI.saveHistory(monitoringResults)
            .then(result => {
                if (!result.success) {
                    console.error('Error saving history:', result.error);
                }
            })
            .catch(error => {
                console.error('Error saving history:', error);
            });
    }, 1000);
}

// Load saved history
function loadSavedHistory() {
    window.monitorAPI.loadHistory()
        .then(result => {
            if (result.success && result.data && Array.isArray(result.data)) {
                monitoringResults = result.data;
                updateStats();
                renderResults();
                
                if (monitoringResults.length > 0) {
                    showNotification(`Loaded ${monitoringResults.length} monitoring results`, 'info');
                }
            } else if (!result.success) {
                console.error('Error loading history:', result.error);
                showNotification('Error loading history', 'error');
            }
        })
        .catch(error => {
            console.error('Error loading history:', error);
            showNotification('Error loading history', 'error');
        });
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification element if it doesn't exist
    let notification = document.getElementById('notification');
    
    if (!notification) {
        notification = document.createElement('div');
        notification.id = 'notification';
        document.body.appendChild(notification);
        
        // Add styles
        notification.style.position = 'fixed';
        notification.style.bottom = '20px';
        notification.style.right = '20px';
        notification.style.padding = '12px 20px';
        notification.style.borderRadius = 'var(--border-radius)';
        notification.style.boxShadow = 'var(--box-shadow)';
        notification.style.zIndex = '1000';
        notification.style.transition = 'var(--transition)';
        notification.style.transform = 'translateY(100px)';
        notification.style.opacity = '0';
    }
    
    // Set type-specific styles
    switch (type) {
        case 'success':
            notification.style.backgroundColor = 'var(--success-color)';
            notification.style.color = 'white';
            break;
        case 'error':
            notification.style.backgroundColor = 'var(--danger-color)';
            notification.style.color = 'white';
            break;
        case 'up':
            notification.style.backgroundColor = 'var(--up-color)';
            notification.style.color = 'white';
            break;
        case 'down':
            notification.style.backgroundColor = 'var(--down-color)';
            notification.style.color = 'white';
            break;
        default:
            notification.style.backgroundColor = 'var(--accent-color)';
            notification.style.color = 'white';
    }
    
    // Set message
    notification.textContent = message;
    
    // Show notification
    setTimeout(() => {
        notification.style.transform = 'translateY(0)';
        notification.style.opacity = '1';
    }, 10);
    
    // Hide notification after 3 seconds
    setTimeout(() => {
        notification.style.transform = 'translateY(100px)';
        notification.style.opacity = '0';
    }, 3000);
}

// Shake element animation
function shakeElement(element) {
    element.classList.add('shake');
    
    // Add shake animation styles if not already added
    if (!document.getElementById('shake-animation')) {
        const style = document.createElement('style');
        style.id = 'shake-animation';
        style.textContent = `
            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
                20%, 40%, 60%, 80% { transform: translateX(5px); }
            }
            .shake {
                animation: shake 0.5s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
            }
        `;
        document.head.appendChild(style);
    }
    
    // Remove class after animation completes
    setTimeout(() => {
        element.classList.remove('shake');
    }, 500);
}

