/**
 * Nokia 3310 Snake II - Game Engine & Interactive Interface
 * Built using HTML5 Canvas, Web Audio API, and Vanilla JS.
 */

// Sound Synthesizer System using Web Audio API
class SoundSystem {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggle(forceState = null) {
        this.enabled = (forceState !== null) ? forceState : !this.enabled;
        return this.enabled;
    }

    playTone(frequency, duration, type = 'square', volume = 0.1) {
        if (!this.enabled) return;
        this.init();
        
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = type;
            osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
            
            gain.gain.setValueAtTime(volume, this.ctx.currentTime);
            // Smooth decay to avoid clicky sounds
            gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {
            console.warn('Audio failed to play', e);
        }
    }

    playClick() {
        this.playTone(1000, 0.05, 'square', 0.05);
    }

    playEat() {
        const now = this.ctx ? this.ctx.currentTime : 0;
        this.playTone(523.25, 0.08, 'square', 0.15); // C5
        setTimeout(() => {
            this.playTone(659.25, 0.12, 'square', 0.15); // E5
        }, 80);
    }

    playBonusEat() {
        const tones = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio
        tones.forEach((tone, idx) => {
            setTimeout(() => {
                this.playTone(tone, 0.1, 'square', 0.15);
            }, idx * 70);
        });
    }

    playGameOver() {
        const now = this.ctx ? this.ctx.currentTime : 0;
        this.playTone(392.00, 0.2, 'sawtooth', 0.15); // G4
        setTimeout(() => {
            this.playTone(311.13, 0.2, 'sawtooth', 0.15); // Eb4
            setTimeout(() => {
                this.playTone(246.94, 0.4, 'sawtooth', 0.2);  // B3 (sad buzz)
            }, 200);
        }, 200);
    }

    playNokiaTune() {
        this.init();
        // Classic Nokia Ringtone Notes: E5, D5, F#4, G#4, C#5, B4, D4, E4, B4, A4, C#4, E4, A4
        const notes = [
            { f: 659.25, d: 0.12 }, // E5
            { f: 587.33, d: 0.12 }, // D5
            { f: 369.99, d: 0.24 }, // F#4
            { f: 415.30, d: 0.24 }, // G#4
            { f: 554.37, d: 0.12 }, // C#5
            { f: 493.88, d: 0.12 }, // B4
            { f: 293.66, d: 0.24 }, // D4
            { f: 329.63, d: 0.24 }, // E4
            { f: 493.88, d: 0.12 }, // B4
            { f: 440.00, d: 0.12 }, // A4
            { f: 277.18, d: 0.24 }, // C#4
            { f: 329.63, d: 0.24 }, // E4
            { f: 440.00, d: 0.48 }  // A4
        ];

        let accumulatedTime = 0;
        notes.forEach(note => {
            setTimeout(() => {
                this.playTone(note.f, note.d, 'square', 0.1);
            }, accumulatedTime);
            accumulatedTime += note.d * 1000 + 40;
        });
    }
}

// Game Controller State
const Game = {
    // Config
    canvas: null,
    ctx: null,
    sounds: new SoundSystem(),
    
    // Grid Details (40 columns by 25 rows inside the 240x150 canvas)
    gridSizeX: 40,
    gridSizeY: 25,
    blockSize: 6, // 40 * 6 = 240, 25 * 6 = 150
    
    // Game State variables
    state: 'menu', // 'menu', 'difficulty', 'mode', 'playing', 'paused', 'gameover'
    snake: [],
    direction: 'RIGHT',
    nextDirection: 'RIGHT',
    directionQueue: [],
    food: { x: 0, y: 0 },
    bonusFood: null, // { x, y, timeLeft }
    bonusTimer: 0,
    score: 0,
    highScore: 0,
    highScoreName: 'NOKIA_BOSS',
    
    // Settings
    speedMode: 'normal', // 'slow', 'normal', 'fast'
    wallMode: 'classic',  // 'classic' (die on hit), 'wrap' (pass through)
    isMuted: false,
    
    // Core Game loop timing
    lastTickTime: 0,
    gameInterval: 160, // Speed in ms per step

    // UI Menu Options Selection Indexes
    menuIndex: 0,
    difficultyIndex: 1, // Normal
    modeIndex: 0, // Classic

    init() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Load configurations
        this.loadScores();
        this.setupEventListeners();
        this.setupThemeSelectors();
        this.updateBatterySignalAnim();
        
        // Boot Nokia greeting
        setTimeout(() => {
            this.sounds.playNokiaTune();
        }, 500);

        // Start render ticker
        requestAnimationFrame((t) => this.tick(t));
        this.renderMenu();
    },

    setupEventListeners() {
        // Physical Keyboard Event Bindings
        window.addEventListener('keydown', (e) => {
            // Audio context permission activation
            this.sounds.init();
            
            let handled = false;
            const num = parseInt(e.key, 10);
            
            // Map arrow keys, WASD, and Nokia Numeric Keypad keydowns
            if (this.state === 'playing') {
                switch (e.key) {
                    case 'ArrowUp':
                    case 'w':
                    case 'W':
                    case '2':
                        this.handleDirectionInput('UP');
                        this.triggerButtonPressEffect('key-2');
                        handled = true;
                        break;
                    case 'ArrowDown':
                    case 's':
                    case 'S':
                    case '8':
                        this.handleDirectionInput('DOWN');
                        this.triggerButtonPressEffect('key-8');
                        handled = true;
                        break;
                    case 'ArrowLeft':
                    case 'a':
                    case 'A':
                    case '4':
                        this.handleDirectionInput('LEFT');
                        this.triggerButtonPressEffect('key-4');
                        handled = true;
                        break;
                    case 'ArrowRight':
                    case 'd':
                    case 'D':
                    case '6':
                        this.handleDirectionInput('RIGHT');
                        this.triggerButtonPressEffect('key-6');
                        handled = true;
                        break;
                    case ' ':
                    case '5':
                        this.pauseGame();
                        this.triggerButtonPressEffect('key-5');
                        handled = true;
                        break;
                }
            } else {
                // Menu Navigation & numeric shortcut keys
                if (!isNaN(num) && num >= 1 && num <= 9) {
                    this.handleNumberInput(num);
                    this.triggerButtonPressEffect(`key-${num}`);
                    handled = true;
                } else {
                    switch (e.key) {
                        case 'ArrowUp':
                        case 'w':
                        case 'W':
                            this.navigateMenu(-1);
                            this.triggerButtonPressEffect('btn-up');
                            handled = true;
                            break;
                        case 'ArrowDown':
                        case 's':
                        case 'S':
                            this.navigateMenu(1);
                            this.triggerButtonPressEffect('btn-down');
                            handled = true;
                            break;
                        case 'Enter':
                        case ' ':
                            this.selectMenuOption();
                            this.triggerButtonPressEffect('btn-menu');
                            handled = true;
                            break;
                        case 'Escape':
                        case 'c':
                        case 'C':
                            this.handleBackOrClear();
                            this.triggerButtonPressEffect('btn-clear');
                            handled = true;
                            break;
                    }
                }
            }

            if (handled) {
                e.preventDefault();
            }
        });

        // Keypad buttons click bindings (1 to 9)
        for (let i = 1; i <= 9; i++) {
            const el = document.getElementById(`key-${i}`);
            if (el) {
                el.addEventListener('click', () => {
                    this.sounds.playClick();
                    this.triggerButtonPressEffect(`key-${i}`);
                    
                    if (this.state === 'playing') {
                        if (i === 2) this.handleDirectionInput('UP');
                        else if (i === 8) this.handleDirectionInput('DOWN');
                        else if (i === 4) this.handleDirectionInput('LEFT');
                        else if (i === 6) this.handleDirectionInput('RIGHT');
                        else if (i === 5) this.pauseGame();
                    } else {
                        this.handleNumberInput(i);
                    }
                });
            }
        }

        // Special keypad buttons click bindings (*, 0, #)
        const extraKeys = ['key-0', 'key-asterisk', 'key-hash'];
        extraKeys.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('click', () => {
                    this.sounds.playClick();
                    this.triggerButtonPressEffect(id);
                });
            }
        });

        // Virtual physical control buttons click bindings
        const ctrlKeys = [
            { id: 'btn-up', action: () => this.handleVirtualNav('UP') },
            { id: 'btn-down', action: () => this.handleVirtualNav('DOWN') },
            { id: 'btn-menu', action: () => this.handleVirtualAction() },
            { id: 'btn-clear', action: () => this.handleBackOrClear() }
        ];
        ctrlKeys.forEach(item => {
            const el = document.getElementById(item.id);
            if (el) {
                el.addEventListener('click', () => {
                    this.sounds.playClick();
                    item.action();
                    this.triggerButtonPressEffect(item.id);
                });
            }
        });

        // High Score Reset Button
        document.getElementById('reset-high-scores').addEventListener('click', () => {
            this.sounds.playClick();
            this.resetScores();
        });

        // Audio toggle panel button
        document.getElementById('toggle-audio-btn').addEventListener('click', (e) => {
            const muted = !this.sounds.toggle();
            this.isMuted = muted;
            e.currentTarget.textContent = muted ? '🔇 Unmute Sounds' : '🔊 Mute Sounds';
            e.currentTarget.classList.toggle('btn-secondary', muted);
            e.currentTarget.classList.toggle('btn-primary', !muted);
            
            // Sync with menu layout state
            const menuAudioOpt = document.querySelector('[data-option="audio"]');
            if (menuAudioOpt) {
                menuAudioOpt.textContent = muted ? '4 AUDIO: OFF' : '4 AUDIO: ON';
            }
        });
    },

    setupThemeSelectors() {
        // Casing shell choices
        const shellColors = document.querySelectorAll('.shell-color');
        const device = document.getElementById('nokia-device');
        shellColors.forEach(btn => {
            btn.addEventListener('click', (e) => {
                shellColors.forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                
                const color = e.currentTarget.dataset.color;
                // Remove existing shell classes
                device.className = 'nokia-3310';
                device.classList.add(`shell-${color}`);
                this.sounds.playClick();
            });
        });

        // LCD Backlight selection options
        const lightColors = document.querySelectorAll('.backlight-color');
        const display = document.getElementById('lcd-display');
        lightColors.forEach(btn => {
            btn.addEventListener('click', (e) => {
                lightColors.forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                
                const light = e.currentTarget.dataset.light;
                // Update backlight class
                display.className = 'lcd-screen';
                display.classList.add(light);
                this.sounds.playClick();
                
                // Triggers subtle body ambient glow sync
                const glow = document.querySelector('.ambient-glow');
                if (glow) {
                    let glowColor = 'rgba(16, 185, 129, 0.15)'; // green
                    if (light === 'amber') glowColor = 'rgba(251, 191, 36, 0.15)';
                    if (light === 'cyan') glowColor = 'rgba(6, 182, 212, 0.15)';
                    if (light === 'mono') glowColor = 'rgba(226, 232, 240, 0.12)';
                    glow.style.background = `radial-gradient(circle, ${glowColor} 0%, rgba(16, 185, 129, 0) 70%)`;
                }
            });
        });
    },

    // Visual button press animation trigger on keypad layout
    triggerButtonPressEffect(btnId) {
        const el = document.getElementById(btnId);
        if (el) {
            el.classList.add('pressed');
            setTimeout(() => {
                el.classList.remove('pressed');
            }, 80);
        }
    },

    handleVirtualNav(direction) {
        if (this.state === 'playing') {
            this.handleDirectionInput(direction);
        } else {
            const diff = (direction === 'UP') ? -1 : 1;
            this.navigateMenu(diff);
        }
    },

    handleVirtualAction() {
        if (this.state === 'playing') {
            this.pauseGame();
        } else {
            this.selectMenuOption();
        }
    },

    handleBackOrClear() {
        if (this.state === 'playing') {
            // C stops game and exits to main menu
            this.endGame(false);
        } else if (this.state === 'difficulty' || this.state === 'mode') {
            this.switchView('menu');
        } else if (this.state === 'paused') {
            this.endGame(false);
        } else if (this.state === 'gameover') {
            this.switchView('menu');
        }
    },

    handleNumberInput(num) {
        if (this.state === 'menu') {
            if (num === 1) {
                this.startGame();
            } else if (num === 2) {
                this.switchView('difficulty');
            } else if (num === 3) {
                this.switchView('mode');
            } else if (num === 4) {
                // Toggle audio
                const muted = this.sounds.toggle();
                this.isMuted = !muted;
                const btn = document.getElementById('toggle-audio-btn');
                btn.textContent = this.isMuted ? '🔇 Unmute Sounds' : '🔊 Mute Sounds';
                btn.classList.toggle('btn-secondary', this.isMuted);
                btn.classList.toggle('btn-primary', !this.isMuted);
                const menuAudioOpt = document.querySelector('[data-option="audio"]');
                if (menuAudioOpt) {
                    menuAudioOpt.textContent = this.isMuted ? '4 AUDIO: OFF' : '4 AUDIO: ON';
                }
            }
        } else if (this.state === 'difficulty') {
            if (num >= 1 && num <= 3) {
                const speeds = ['slow', 'normal', 'fast'];
                this.difficultyIndex = num - 1;
                this.speedMode = speeds[this.difficultyIndex];
                
                // Update active class in list
                const options = document.querySelectorAll('#screen-difficulty .menu-option');
                options.forEach((opt, idx) => {
                    if (idx === this.difficultyIndex) opt.classList.add('active');
                    else opt.classList.remove('active');
                });
                
                this.switchView('menu');
            }
        } else if (this.state === 'mode') {
            if (num >= 1 && num <= 2) {
                const modes = ['classic', 'wrap'];
                this.modeIndex = num - 1;
                this.wallMode = modes[this.modeIndex];
                
                // Update active class in list
                const options = document.querySelectorAll('#screen-mode .menu-option');
                options.forEach((opt, idx) => {
                    if (idx === this.modeIndex) opt.classList.add('active');
                    else opt.classList.remove('active');
                });
                
                this.switchView('menu');
            }
        } else if (this.state === 'gameover') {
            if (num === 5) {
                this.startGame();
            }
        }
    },

    navigateMenu(diff) {
        this.sounds.playClick();
        
        if (this.state === 'menu') {
            const options = document.querySelectorAll('#screen-menu .menu-option');
            options[this.menuIndex].classList.remove('active');
            
            this.menuIndex = (this.menuIndex + diff + options.length) % options.length;
            options[this.menuIndex].classList.add('active');
        } else if (this.state === 'difficulty') {
            const options = document.querySelectorAll('#screen-difficulty .menu-option');
            options[this.difficultyIndex].classList.remove('active');
            
            this.difficultyIndex = (this.difficultyIndex + diff + options.length) % options.length;
            options[this.difficultyIndex].classList.add('active');
        } else if (this.state === 'mode') {
            const options = document.querySelectorAll('#screen-mode .menu-option');
            options[this.modeIndex].classList.remove('active');
            
            this.modeIndex = (this.modeIndex + diff + options.length) % options.length;
            options[this.modeIndex].classList.add('active');
        }
    },

    selectMenuOption() {
        this.sounds.playClick();
        
        if (this.state === 'menu') {
            const option = document.querySelectorAll('#screen-menu .menu-option')[this.menuIndex].dataset.option;
            if (option === 'start') {
                this.startGame();
            } else if (option === 'difficulty') {
                this.switchView('difficulty');
            } else if (option === 'mode') {
                this.switchView('mode');
            } else if (option === 'audio') {
                const muted = this.sounds.toggle();
                this.isMuted = !muted;
                
                const btn = document.getElementById('toggle-audio-btn');
                btn.textContent = this.isMuted ? '🔇 Unmute Sounds' : '🔊 Mute Sounds';
                btn.classList.toggle('btn-secondary', this.isMuted);
                btn.classList.toggle('btn-primary', !this.isMuted);
                
                const menuAudioOpt = document.querySelector('[data-option="audio"]');
                menuAudioOpt.textContent = this.isMuted ? '4 AUDIO: OFF' : '4 AUDIO: ON';
            }
        } else if (this.state === 'difficulty') {
            const speed = document.querySelectorAll('#screen-difficulty .menu-option')[this.difficultyIndex].dataset.speed;
            this.speedMode = speed;
            this.switchView('menu');
        } else if (this.state === 'mode') {
            const mode = document.querySelectorAll('#screen-mode .menu-option')[this.modeIndex].dataset.mode;
            this.wallMode = mode;
            this.switchView('menu');
        } else if (this.state === 'paused') {
            this.resumeGame();
        } else if (this.state === 'gameover') {
            this.startGame();
        }
    },

    switchView(viewName) {
        // Toggle screen visibility layers
        document.querySelectorAll('.screen-content > .screen-view').forEach(view => {
            view.classList.remove('active');
        });
        
        const targetView = document.getElementById(`screen-${viewName}`);
        if (targetView) {
            targetView.classList.add('active');
        }
        
        this.state = viewName;
    },

    handleDirectionInput(dir) {
        // Prevent opposite direction change when playing
        const opposite = {
            'UP': 'DOWN',
            'DOWN': 'UP',
            'LEFT': 'RIGHT',
            'RIGHT': 'LEFT'
        };

        if (this.directionQueue.length < 3) {
            const lastQueuedDir = this.directionQueue.length > 0 
                ? this.directionQueue[this.directionQueue.length - 1] 
                : this.direction;
                
            if (dir !== opposite[lastQueuedDir] && dir !== lastQueuedDir) {
                this.directionQueue.push(dir);
            }
        }
    },

    startGame() {
        this.score = 0;
        document.getElementById('current-score').textContent = '0000';
        
        // Config speeds
        if (this.speedMode === 'slow') this.gameInterval = 240;
        else if (this.speedMode === 'normal') this.gameInterval = 160;
        else if (this.speedMode === 'fast') this.gameInterval = 100;

        // Reset elements
        this.direction = 'RIGHT';
        this.nextDirection = 'RIGHT';
        this.directionQueue = [];
        this.bonusFood = null;
        this.bonusTimer = 0;
        
        // Build initial snake (length 4 in the center)
        const startX = Math.floor(this.gridSizeX / 2);
        const startY = Math.floor(this.gridSizeY / 2);
        this.snake = [
            { x: startX, y: startY },
            { x: startX - 1, y: startY },
            { x: startX - 2, y: startY },
            { x: startX - 3, y: startY }
        ];

        this.spawnFood();
        this.switchView('playing');
        this.lastTickTime = performance.now();
    },

    pauseGame() {
        if (this.state === 'playing') {
            this.state = 'paused';
            document.getElementById('screen-pause').classList.add('active');
        }
    },

    resumeGame() {
        if (this.state === 'paused') {
            this.state = 'playing';
            document.getElementById('screen-pause').classList.remove('active');
            this.lastTickTime = performance.now();
        }
    },

    spawnFood() {
        let attempts = 0;
        let valid = false;
        let rx, ry;
        
        // Spawn standard food (avoid spawning on the snake)
        while (!valid && attempts < 500) {
            rx = Math.floor(Math.random() * (this.gridSizeX - 2)) + 1;
            ry = Math.floor(Math.random() * (this.gridSizeY - 2)) + 1;
            
            valid = !this.snake.some(segment => segment.x === rx && segment.y === ry);
            attempts++;
        }

        this.food = { x: rx, y: ry };

        // Chance to spawn special bonus food (bug) based on score intervals (every 40-50 pts)
        if (Math.random() < 0.25 && !this.bonusFood && this.score > 20) {
            let bonusValid = false;
            let bx, by;
            while (!bonusValid) {
                bx = Math.floor(Math.random() * (this.gridSizeX - 2)) + 1;
                by = Math.floor(Math.random() * (this.gridSizeY - 2)) + 1;
                bonusValid = !this.snake.some(seg => seg.x === bx && seg.y === by) && (bx !== rx || by !== ry);
            }
            // Active for 6-8 seconds
            this.bonusFood = { x: bx, y: by, timeLeft: 8000 };
            this.bonusTimer = performance.now();
        }
    },

    // Main Update tick loop runner
    tick(timestamp) {
        requestAnimationFrame((t) => this.tick(t));

        if (this.state !== 'playing') {
            // Draw standby layouts
            return;
        }

        // Handle delta time execution
        const elapsed = timestamp - this.lastTickTime;
        
        // Handle Bonus Food Timer Countdown
        if (this.bonusFood) {
            const timeDiff = timestamp - this.bonusTimer;
            this.bonusFood.timeLeft -= timeDiff;
            this.bonusTimer = timestamp;
            if (this.bonusFood.timeLeft <= 0) {
                this.bonusFood = null;
            }
        }

        if (elapsed >= this.gameInterval) {
            this.lastTickTime = timestamp - (elapsed % this.gameInterval);
            this.update();
            this.draw();
        }
    },

    update() {
        // Read directions from queue
        if (this.directionQueue.length > 0) {
            this.direction = this.directionQueue.shift();
        }

        // Calculate next head position
        const head = { ...this.snake[0] };
        switch (this.direction) {
            case 'UP': head.y -= 1; break;
            case 'DOWN': head.y += 1; break;
            case 'LEFT': head.x -= 1; break;
            case 'RIGHT': head.x += 1; break;
        }

        // Boundaries impact checks
        if (this.wallMode === 'classic') {
            // Solid walls: collision triggers game over
            if (head.x < 0 || head.x >= this.gridSizeX || head.y < 0 || head.y >= this.gridSizeY) {
                this.triggerGameOver();
                return;
            }
        } else {
            // Wrap-around screen mode
            if (head.x < 0) head.x = this.gridSizeX - 1;
            else if (head.x >= this.gridSizeX) head.x = 0;
            
            if (head.y < 0) head.y = this.gridSizeY - 1;
            else if (head.y >= this.gridSizeY) head.y = 0;
        }

        // Self-collision check
        if (this.snake.some(segment => segment.x === head.x && segment.y === head.y)) {
            this.triggerGameOver();
            return;
        }

        // Push new head
        this.snake.unshift(head);

        // Check if ate normal food
        if (head.x === this.food.x && head.y === this.food.y) {
            this.score += 10;
            this.sounds.playEat();
            this.spawnFood();
            this.updateScoreDisplay();
        } 
        // Check if ate bonus bug
        else if (this.bonusFood && head.x === this.bonusFood.x && head.y === this.bonusFood.y) {
            // Dynamic bonus score based on time remaining
            const bonusPts = Math.max(10, Math.floor(this.bonusFood.timeLeft / 200)) * 5; // up to 200 points
            this.score += bonusPts;
            this.sounds.playBonusEat();
            this.bonusFood = null;
            this.spawnFood();
            this.updateScoreDisplay();
        }
        else {
            // Pop tail if no food eaten
            this.snake.pop();
        }
    },

    updateScoreDisplay() {
        const scoreStr = String(this.score).padStart(4, '0');
        document.getElementById('current-score').textContent = scoreStr;
    },

    triggerDeviceVibe() {
        const device = document.getElementById('nokia-device');
        if (device) {
            device.classList.add('vibrate');
            setTimeout(() => {
                device.classList.remove('vibrate');
            }, 200);
        }
    },

    triggerGameOver() {
        this.sounds.playGameOver();
        this.triggerDeviceVibe();
        
        let newHighScore = false;
        if (this.score > this.highScore) {
            this.highScore = this.score;
            newHighScore = true;
            localStorage.setItem('nokia_snake_highscore', this.highScore);
            document.getElementById('high-score-val').textContent = String(this.highScore).padStart(4, '0');
        }

        document.getElementById('final-score').textContent = String(this.score).padStart(4, '0');
        const banner = document.getElementById('new-high-score-banner');
        if (newHighScore) {
            banner.classList.add('active');
        } else {
            banner.classList.remove('active');
        }

        this.switchView('gameover');
    },

    endGame(toMenu = true) {
        this.snake = [];
        this.bonusFood = null;
        if (toMenu) {
            this.switchView('menu');
        }
    },

    // Graphical canvas drawing
    draw() {
        // Read color configurations from theme stylesheet
        const computedStyle = getComputedStyle(document.documentElement);
        const pixelColor = computedStyle.getPropertyValue('--lcd-pixel').trim() || '#2b3e2b';
        
        // Clear viewport
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw LCD border decoration (classic Nokia thin boundary lines)
        this.ctx.strokeStyle = pixelColor;
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(0.5, 0.5, this.canvas.width - 1, this.canvas.height - 1);
        
        // Draw standard food (Classic Nokia circular insect or centered dot)
        const fx = this.food.x * this.blockSize;
        const fy = this.food.y * this.blockSize;
        
        // Draw pixel pixelated insect shape for food
        this.ctx.fillStyle = pixelColor;
        // Draw cross-like bug
        this.ctx.fillRect(fx + 2, fy, 2, 6);
        this.ctx.fillRect(fx, fy + 2, 6, 2);
        this.ctx.fillRect(fx + 1, fy + 1, 4, 4);

        // Draw bonus food (pulsating large insect)
        if (this.bonusFood) {
            // Flash/blink speed based on remaining duration
            const flash = Math.floor(this.bonusFood.timeLeft / 150) % 2 === 0;
            if (flash) {
                const bx = this.bonusFood.x * this.blockSize;
                const by = this.bonusFood.y * this.blockSize;
                // Draw 2x2 fat beetle bug
                this.ctx.fillRect(bx, by + 1, 6, 4);
                this.ctx.fillRect(bx + 1, by, 4, 6);
                this.ctx.clearRect(bx + 2, by + 2, 2, 2); // hollow interior
                
                // Draw countdown progress line at the bottom of the canvas
                const progressWidth = (this.bonusFood.timeLeft / 8000) * (this.canvas.width - 4);
                this.ctx.fillRect(2, this.canvas.height - 4, progressWidth, 2);
            }
        }

        // Draw Snake Segments
        this.snake.forEach((segment, index) => {
            const sx = segment.x * this.blockSize;
            const sy = segment.y * this.blockSize;
            
            this.ctx.fillStyle = pixelColor;
            
            if (index === 0) {
                // Head: Draw block with classic Nokia snake look (slightly customized dot or solid block)
                this.ctx.fillRect(sx, sy, this.blockSize, this.blockSize);
                
                // Draw tiny pixel eyes based on heading direction
                this.ctx.fillStyle = getComputedStyle(document.getElementById('lcd-display')).getPropertyValue('--lcd-bg').trim() || '#c7f0d0';
                switch (this.direction) {
                    case 'UP':
                        this.ctx.fillRect(sx + 1, sy + 1, 1, 1);
                        this.ctx.fillRect(sx + 4, sy + 1, 1, 1);
                        break;
                    case 'DOWN':
                        this.ctx.fillRect(sx + 1, sy + 4, 1, 1);
                        this.ctx.fillRect(sx + 4, sy + 4, 1, 1);
                        break;
                    case 'LEFT':
                        this.ctx.fillRect(sx + 1, sy + 1, 1, 1);
                        this.ctx.fillRect(sx + 1, sy + 4, 1, 1);
                        break;
                    case 'RIGHT':
                        this.ctx.fillRect(sx + 4, sy + 1, 1, 1);
                        this.ctx.fillRect(sx + 4, sy + 4, 1, 1);
                        break;
                }
            } else {
                // Body Segment: pixel-art chain pattern (hollow inner pixel)
                this.ctx.fillRect(sx, sy, this.blockSize, this.blockSize);
                // Clear the center pixel to give a retro hollow chain appearance
                const innerBgColor = computedStyle.getPropertyValue('--lcd-bg').trim() || '#c7f0d0';
                this.ctx.fillStyle = innerBgColor;
                this.ctx.fillRect(sx + 1, sy + 1, this.blockSize - 2, this.blockSize - 2);
            }
        });
    },

    // Persistent Storage Score Syncs
    loadScores() {
        const storedScore = localStorage.getItem('nokia_snake_highscore');
        if (storedScore) {
            this.highScore = parseInt(storedScore, 10);
        } else {
            this.highScore = 550; // Mock classic initial highscore
            localStorage.setItem('nokia_snake_highscore', this.highScore);
        }
        
        document.getElementById('high-score-val').textContent = String(this.highScore).padStart(4, '0');
        
        // Mock randomized nickname
        const names = ['NOKIA_BOSS', 'MATRIX_NEO', '3310_LEGEND', 'PIXEL_CHAMP', 'SLITHER_PRO'];
        this.highScoreName = names[Math.floor(Math.random() * names.length)];
        document.getElementById('high-score-name').textContent = this.highScoreName;
    },

    resetScores() {
        this.highScore = 0;
        localStorage.setItem('nokia_snake_highscore', 0);
        document.getElementById('high-score-val').textContent = '0000';
    },

    // Backlight / Signal bars dynamic nostalgic fluctuations
    updateBatterySignalAnim() {
        setInterval(() => {
            const sig = document.getElementById('signal-bars');
            const bat = document.getElementById('battery-bars');
            
            // Randomly drop 1 bar occasionally for realism, then return to full
            if (sig) {
                sig.className = 'signal-indicator';
                const sLvl = Math.random() < 0.15 ? 3 : 4;
                sig.classList.add(`signal-${sLvl}`);
            }
            if (bat) {
                bat.className = 'battery-indicator';
                const bLvl = Math.random() < 0.05 ? 3 : 4;
                bat.classList.add(`bat-${bLvl}`);
            }
        }, 6000);
    },

    renderMenu() {
        // Initial setup for CSS options class indicators
        const menuOptions = document.querySelectorAll('#screen-menu .menu-option');
        menuOptions.forEach((opt, idx) => {
            if (idx === this.menuIndex) opt.classList.add('active');
            else opt.classList.remove('active');
        });
    }
};

// Start the module on window loading
window.addEventListener('DOMContentLoaded', () => {
    Game.init();
});
