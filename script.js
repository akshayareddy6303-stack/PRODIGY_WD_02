class QuantumStopwatch {
    constructor() {
        this.state = this.loadState();
        this.worker = null;
        this.init();
    }

    loadState() {
        const saved = localStorage.getItem('v2_chrono_storage');
        const defaultState = { isRunning: false, startTime: 0, accumulatedTime: 0, laps: [] };
        if (!saved) return defaultState;
        
        const parsed = JSON.parse(saved);
        if (parsed.isRunning) {
            // Calculate drift while page was closed/refreshed
            parsed.accumulatedTime += (Date.now() - parsed.lastTimestamp);
        }
        return parsed;
    }

    saveState() {
        this.state.lastTimestamp = Date.now();
        localStorage.setItem('v2_chrono_storage', JSON.stringify(this.state));
    }

    init() {
        this.dom = {
            display: document.getElementById("display"),
            startBtn: document.getElementById("startBtn"),
            pauseBtn: document.getElementById("pauseBtn"),
            resetBtn: document.getElementById("resetBtn"),
            lapBtn: document.getElementById("lapBtn"),
            lapList: document.getElementById("lapList"),
            clearLaps: document.getElementById("clearLaps")
        };

        this.setupWorker();
        this.attachListeners();
        this.updateUI();
        this.renderTime(this.state.accumulatedTime);
        this.renderLaps();

        if (this.state.isRunning) this.start(true);
    }

    setupWorker() {
        // High-precision worker ensures timing continues even in background tabs
        const workerBlob = new Blob([`
            let i = null;
            self.onmessage = function(e) {
                if (e.data === 'START') {
                    i = setInterval(() => self.postMessage('TICK'), 10);
                } else {
                    clearInterval(i);
                }
            };
        `], { type: 'application/javascript' });
        
        this.worker = new Worker(URL.createObjectURL(workerBlob));
        this.worker.onmessage = () => {
            const now = Date.now();
            const elapsed = now - this.state.startTime;
            this.renderTime(elapsed);
        };
    }

    attachListeners() {
        this.dom.startBtn.onclick = () => this.start();
        this.dom.pauseBtn.onclick = () => this.pause();
        this.dom.resetBtn.onclick = () => this.reset();
        this.dom.lapBtn.onclick = () => this.recordLap();
        this.dom.clearLaps.onclick = () => {
            this.state.laps = [];
            this.renderLaps();
            this.saveState();
        };

        // Save state before user leaves or refreshes
        window.onbeforeunload = () => this.saveState();
    }

    start(isResuming = false) {
        if (!isResuming) {
            this.state.startTime = Date.now() - this.state.accumulatedTime;
        } else {
            // Keep the relative startTime from before the refresh
            this.state.startTime = Date.now() - this.state.accumulatedTime;
        }
        
        this.state.isRunning = true;
        this.worker.postMessage('START');
        this.dom.display.classList.add('running');
        this.updateUI();
    }

    pause() {
        this.worker.postMessage('STOP');
        this.state.accumulatedTime = Date.now() - this.state.startTime;
        this.state.isRunning = false;
        this.dom.display.classList.remove('running');
        this.updateUI();
        this.saveState();
    }

    reset() {
        this.pause();
        this.state.accumulatedTime = 0;
        this.state.laps = [];
        this.renderTime(0);
        this.renderLaps();
        localStorage.removeItem('v2_chrono_storage');
        this.updateUI();
    }

    recordLap() {
        const total = Date.now() - this.state.startTime;
        this.state.laps.unshift({ 
            id: this.state.laps.length + 1, 
            time: total 
        });
        this.renderLaps();
        this.saveState();
    }

    format(ms) {
        if (ms < 0) ms = 0;
        const totalSeconds = Math.floor(ms / 1000);
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = totalSeconds % 60;
        const c = Math.floor((ms % 1000) / 10);

        return {
            main: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
            ms: `.${String(c).padStart(2, '0')}`
        };
    }

    renderTime(ms) {
        const f = this.format(ms);
        this.dom.display.innerHTML = `${f.main}<span class="time-ms">${f.ms}</span>`;
    }

    renderLaps() {
        if (this.state.laps.length === 0) {
            this.dom.lapList.innerHTML = '<div class="empty-msg">No Laps Recorded</div>';
            return;
        }
        this.dom.lapList.innerHTML = this.state.laps.map(l => {
            const f = this.format(l.time);
            return `<div class="lap-item">
                <span style="color:var(--primary-neon); font-weight:bold;">#${l.id}</span>
                <span>${f.main}${f.ms}</span>
            </div>`;
        }).join('');
    }

    updateUI() {
        this.dom.startBtn.disabled = this.state.isRunning;
        this.dom.pauseBtn.disabled = !this.state.isRunning;
        this.dom.lapBtn.disabled = !this.state.isRunning;
    }
}

// Initializing the component
const stopwatch = new QuantumStopwatch();