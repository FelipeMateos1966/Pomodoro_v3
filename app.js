document.addEventListener('DOMContentLoaded', () => {
    // Service Worker Registration
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js')
            .then(registration => console.log('Service Worker registered successfully:', registration))
            .catch(error => console.log('Service Worker registration failed:', error));
    }

    // DOM Elements
    const appContainer = document.getElementById('app-container');
    const timeDisplay = document.getElementById('time-display');
    const progressRingFg = document.querySelector('.progress-ring__fg');
    const startPauseBtn = document.getElementById('start-pause-btn');
    const skipBtn = document.getElementById('skip-btn');
    const resetBtn = document.getElementById('reset-btn');
    const settingsBtn = document.getElementById('settings-btn');
    const closeSettingsBtn = document.getElementById('close-settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const cycleIndicatorsContainer = document.getElementById('cycle-indicators');
    const currentStateLabel = document.getElementById('current-state-label');

    // Settings Inputs
    const workDurationInput = document.getElementById('work-duration');
    const shortBreakDurationInput = document.getElementById('short-break-duration');
    const longBreakDurationInput = document.getElementById('long-break-duration');
    const cyclesInput = document.getElementById('cycles-before-long-break');
    const autoContinueToggle = document.getElementById('auto-continue-toggle');
    const tickSoundToggle = document.getElementById('tick-sound-toggle');

    // Timer State
    let settings = {
        work: 25,
        shortBreak: 5,
        longBreak: 15,
        cycles: 4,
        autoContinue: false,
        tickSound: false
    };

    let timerId = null;
    let currentState = 'work'; // 'work', 'shortBreak', 'longBreak'
    let currentCycle = 1;
    let totalTime = settings.work * 60;
    let timeLeft = totalTime;
    let isPaused = true;

    // Audio
    const endSound = new Audio('https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg');
    const tickSound = new Audio('https://actions.google.com/sounds/v1/alarms/tick_tock_clock.ogg');
    tickSound.loop = true;

    // Progress Ring
    const radius = progressRingFg.r.baseVal.value;
    const circumference = 2 * Math.PI * radius;
    progressRingFg.style.strokeDasharray = `${circumference} ${circumference}`;
    progressRingFg.style.strokeDashoffset = circumference;

    function setProgress(percent) {
        const offset = circumference - (percent / 100) * circumference;
        progressRingFg.style.strokeDashoffset = offset;
    }

    function updateDisplay() {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        document.title = `${timeDisplay.textContent} - ${currentStateLabel.textContent}`;
        const percent = ((totalTime - timeLeft) / totalTime) * 100;
        setProgress(percent);
    }

    function switchState() {
        if (currentState === 'work') {
            if (currentCycle >= settings.cycles) {
                currentState = 'longBreak';
                totalTime = settings.longBreak * 60;
                currentStateLabel.textContent = 'Descanso Largo';
            } else {
                currentState = 'shortBreak';
                totalTime = settings.shortBreak * 60;
                currentStateLabel.textContent = 'Descanso Corto';
            }
            currentCycle++;
        } else {
            currentState = 'work';
            totalTime = settings.work * 60;
            currentStateLabel.textContent = 'Work';
            if (currentCycle > settings.cycles) { // Reset after long break
                currentCycle = 1;
            }
        }
        appContainer.className = `state-${currentState.replace('B', '-b')}`;
        timeLeft = totalTime;
        updateCycleIndicators();
        updateDisplay();
    }

    function timer() {
        if (timeLeft > 0) {
            timeLeft--;
            updateDisplay();
        } else {
            clearInterval(timerId);
            timerId = null;
            endSound.play();
            showNotification(`¡Tiempo de ${currentState === 'work' ? 'descansar' : 'trabajar'}!`);
            switchState();
            if (settings.autoContinue) {
                startTimer();
            } else {
                isPaused = true;
                startPauseBtn.textContent = 'Iniciar';
                if (settings.tickSound) tickSound.pause();
            }
        }
    }

    function startTimer() {
        if (timerId === null) {
            isPaused = false;
            startPauseBtn.textContent = 'Pausar';
            timerId = setInterval(timer, 1000);
            if (settings.tickSound && currentState === 'work') tickSound.play();
        }
    }

    function pauseTimer() {
        clearInterval(timerId);
        timerId = null;
        isPaused = true;
        startPauseBtn.textContent = 'Continuar';
        if (settings.tickSound) tickSound.pause();
    }

    function startPauseHandler() {
        if (isPaused) {
            startTimer();
        } else {
            pauseTimer();
        }
    }

    function skipHandler() {
        if (confirm('¿Seguro que quieres saltar este intervalo?')) {
            clearInterval(timerId);
            timerId = null;
            switchState();
            isPaused = true;
            startPauseBtn.textContent = 'Iniciar';
            if (settings.tickSound) tickSound.pause();
        }
    }

    function resetHandler() {
        if (confirm('¿Seguro que quieres reiniciar el ciclo completo?')) {
            pauseTimer();
            currentState = 'work';
            currentCycle = 1;
            totalTime = settings.work * 60;
            timeLeft = totalTime;
            appContainer.className = 'state-work';
            currentStateLabel.textContent = 'Work';
            updateCycleIndicators();
            updateDisplay();
        }
    }

    function updateCycleIndicators() {
        cycleIndicatorsContainer.innerHTML = '';
        for (let i = 0; i < settings.cycles; i++) {
            const dot = document.createElement('div');
            dot.classList.add('cycle-dot');
            if (i < currentCycle - 1) {
                dot.classList.add('completed');
            }
            cycleIndicatorsContainer.appendChild(dot);
        }
    }

    function loadSettings() {
        const savedSettings = JSON.parse(localStorage.getItem('focusFlowSettings'));
        if (savedSettings) {
            settings = savedSettings;
        }
        workDurationInput.value = settings.work;
        shortBreakDurationInput.value = settings.shortBreak;
        longBreakDurationInput.value = settings.longBreak;
        cyclesInput.value = settings.cycles;
        autoContinueToggle.checked = settings.autoContinue;
        tickSoundToggle.checked = settings.tickSound;
        resetHandler(); // Apply settings to the timer
    }

    function saveSettings() {
        settings.work = parseInt(workDurationInput.value, 10);
        settings.shortBreak = parseInt(shortBreakDurationInput.value, 10);
        settings.longBreak = parseInt(longBreakDurationInput.value, 10);
        settings.cycles = parseInt(cyclesInput.value, 10);
        settings.autoContinue = autoContinueToggle.checked;
        settings.tickSound = tickSoundToggle.checked;
        localStorage.setItem('focusFlowSettings', JSON.stringify(settings));
        alert('Configuración guardada. El ciclo se reiniciará para aplicar los cambios.');
        resetHandler();
    }

    function showNotification(body) {
        if (Notification.permission === 'granted') {
            navigator.serviceWorker.getRegistration().then(reg => {
                if (reg) {
                    reg.showNotification('FocusFlow', {
                        body: body,
                        icon: 'icons/icon-192x192.png',
                        vibrate: [200, 100, 200]
                    });
                }
            });
        }
    }

    // Event Listeners
    startPauseBtn.addEventListener('click', startPauseHandler);
    skipBtn.addEventListener('click', skipHandler);
    resetBtn.addEventListener('click', resetHandler);

    settingsBtn.addEventListener('click', () => settingsModal.classList.remove('hidden'));
    closeSettingsBtn.addEventListener('click', () => {
        settingsModal.classList.add('hidden');
        saveSettings();
    });
    window.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            settingsModal.classList.add('hidden');
            saveSettings();
        }
    });

    // Initial Setup
    loadSettings();
    Notification.requestPermission();
});