/* ==========================================================================
   LÓGICA DEL PROTOTIPO: MOTOR DE GAMIFICACIÓN E INTERACTIVIDAD
   ========================================================================== */

// Estado del juego (Cargado desde localStorage si existe)
let gameState = {
    xp: 0,
    level: 1,
    unlockedBadges: [],
    completedActivities: []
};

// Configuración de niveles de XP
const MAX_XP = 600;

// Sistema de sonido sintetizado por Web Audio API (Bajo consumo, cero archivos externos)
class SynthAudio {
    constructor() {
        this.ctx = null;
        this.enabled = false;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    toggle() {
        this.init();
        this.enabled = !this.enabled;
        return this.enabled;
    }

    playTone(frequency, duration, type = 'sine', slideTo = 0) {
        if (!this.enabled) return;
        this.init();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(frequency, this.ctx.currentTime);
        
        if (slideTo > 0) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
        }

        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playClick() {
        this.playTone(800, 0.05, 'triangle');
    }

    playSuccess() {
        const now = this.ctx ? this.ctx.currentTime : 0;
        this.playTone(523.25, 0.1, 'sine'); // C5
        setTimeout(() => this.playTone(659.25, 0.1, 'sine'), 100); // E5
        setTimeout(() => this.playTone(783.99, 0.15, 'sine'), 200); // G5
        setTimeout(() => this.playTone(1046.50, 0.25, 'sine'), 300); // C6
    }

    playError() {
        this.playTone(180, 0.3, 'sawtooth', 80);
    }

    playLevelUp() {
        // Melodía triunfal retro de videojuegos
        const notes = [261.63, 329.63, 392.00, 523.25, 392.00, 523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
            setTimeout(() => {
                this.playTone(freq, 0.12, 'square');
            }, idx * 100);
        });
    }
}

const audio = new SynthAudio();

// Inicialización de componentes DOM
document.addEventListener('DOMContentLoaded', () => {
    loadGame();
    initNavigation();
    initGameInteractions();
    updateUI();
});

// Guardar y cargar estado
function saveGame() {
    localStorage.setItem('cyber_heroes_state', JSON.stringify(gameState));
}

function loadGame() {
    const saved = localStorage.getItem('cyber_heroes_state');
    if (saved) {
        try {
            gameState = JSON.parse(saved);
        } catch (e) {
            console.error("Error al cargar estado de juego", e);
        }
    }
}

// Navegación fluida de pestañas
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    const sections = document.querySelectorAll('.page-section');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            audio.playClick();
            const target = link.getAttribute('data-target');
            
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            sections.forEach(sec => {
                sec.classList.remove('active');
                if (sec.id === `page-${target}`) {
                    sec.classList.add('active');
                }
            });
        });
    });

    // Botones de inicio "Entrar a módulo"
    const goModuleButtons = document.querySelectorAll('.btn-go-module');
    goModuleButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-target');
            const correspondingNavLink = document.querySelector(`.nav-link[data-target="${target}"]`);
            if (correspondingNavLink) correspondingNavLink.click();
        });
    });

    // Control de silencio / sonido
    const soundBtn = document.getElementById('sound-btn');
    soundBtn.addEventListener('click', () => {
        const isEnabled = audio.toggle();
        soundBtn.textContent = isEnabled ? '🔊' : '🔇';
        if (isEnabled) {
            audio.playTone(440, 0.1);
        }
    });
}

// Lógica de interactividad en juegos y simuladores
function initGameInteractions() {
    
    // --- TEST DIAGNÓSTICO (PÁGINA PRINCIPAL) ---
    const btnComenzarDiag = document.getElementById('btn-comenzar-entrenamiento');
    const diagContainer = document.getElementById('diagnostic-quiz-container');
    
    btnComenzarDiag.addEventListener('click', () => {
        audio.playClick();
        btnComenzarDiag.classList.add('hidden');
        diagContainer.classList.remove('hidden');
    });

    const diagOptions = document.querySelectorAll('.btn-option[data-quiz="diag"]');
    diagOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            const isCorrect = opt.getAttribute('data-correct') === 'true';
            const feedback = document.getElementById('diagnostic-feedback');
            
            // Bloquear opciones
            diagOptions.forEach(btn => btn.disabled = true);
            
            if (isCorrect) {
                opt.classList.add('selected-correct');
                feedback.innerHTML = "🎯 <strong>¡Excelente respuesta!</strong> Has demostrado tener buen sentido común. Validar desde canales oficiales es la mejor barrera contra el robo de cuentas de redes sociales. <br><br><strong>+50 XP ganados. ¡Medalla desbloqueada!</strong>";
                feedback.className = "quiz-feedback success";
                audio.playSuccess();
                addXp(50);
                unlockBadge('badge-diagnostico');
            } else {
                opt.classList.add('selected-incorrect');
                feedback.innerHTML = "❌ <strong>¡Cuidado!</strong> Caer en la presión de 'urgencia' del mensaje es la forma más común en que hackean las cuentas (Phishing). <br><br><strong>+50 XP ganados por completar el diagnóstico. ¡Medalla desbloqueada!</strong>";
                feedback.className = "quiz-feedback error";
                audio.playError();
                // Damos XP de todas formas por completar el test diagnóstico (evaluación formativa inicial)
                addXp(50);
                unlockBadge('badge-diagnostico');
            }
            feedback.classList.remove('hidden');
        });
    });

    // --- MÓDULO 1: SIMULACIÓN DE BÚSQUEDA ---
    const btnSimular = document.getElementById('btn-simular-busqueda');
    btnSimular.addEventListener('click', () => {
        const inputVal = document.getElementById('search-input').value.trim();
        const resultsSim = document.getElementById('search-results-sim');
        
        if (inputVal === "") {
            audio.playError();
            alert("Por favor introduce un nombre para simular la búsqueda.");
            return;
        }

        audio.playClick();
        // Reemplazar marcadores de nombre en los resultados simulados
        const titleElements = resultsSim.querySelectorAll('.result-title');
        titleElements.forEach(el => {
            el.innerHTML = el.innerHTML.replace('[Nombre]', inputVal);
        });

        resultsSim.classList.remove('hidden');
    });

    const btnReclamarReto1 = document.getElementById('btn-reclamar-reto1');
    btnReclamarReto1.addEventListener('click', () => {
        if (markActivityCompleted('reto_huella_1')) {
            audio.playSuccess();
            addXp(50);
            btnReclamarReto1.disabled = true;
            btnReclamarReto1.textContent = "Reto completado ✔️";
        }
    });

    // --- MÓDULO 1: QUIZ CIUDADANÍA ---
    const quiz1Options = document.querySelectorAll('.btn-option[data-quiz="m1"]');
    quiz1Options.forEach(opt => {
        opt.addEventListener('click', () => {
            const isCorrect = opt.getAttribute('data-correct') === 'true';
            const feedback = document.getElementById('quiz1-feedback');
            
            quiz1Options.forEach(btn => btn.disabled = true);
            
            if (isCorrect) {
                opt.classList.add('selected-correct');
                feedback.innerHTML = "🎯 <strong>¡Correcto!</strong> Dialogar de forma asertiva y privada es la mejor norma de convivencia digital (Netiqueta). Cuidas a tus amigos y evitas que la foto sea viral.<br><br><strong>+100 XP ganados. ¡Medalla desbloqueada!</strong>";
                feedback.className = "quiz-feedback success";
                audio.playSuccess();
                addXp(100);
                unlockBadge('badge-huella');
            } else {
                opt.classList.add('selected-incorrect');
                feedback.innerHTML = "❌ <strong>Incorrecto.</strong> Vengarse o ignorar el ciberbullying solo empeora las cosas. La netiqueta nos dice que debemos resolver los conflictos de manera educada e interpersonal.<br><br>Intenta de nuevo en el siguiente módulo.";
                feedback.className = "quiz-feedback error";
                audio.playError();
            }
            feedback.classList.remove('hidden');
        });
    });

    // --- MÓDULO 2: SIMULADOR FAKE NEWS (MITOS VS REALIDAD) ---
    const btnFakeFalso = document.getElementById('btn-fake-news-falso');
    const btnFakeVerdadero = document.getElementById('btn-fake-news-verdadero');
    const fakeFeedback = document.getElementById('fake-news-feedback');

    btnFakeFalso.addEventListener('click', () => {
        // Falso es la respuesta correcta (Es Fake News)
        btnFakeFalso.disabled = true;
        btnFakeVerdadero.disabled = true;
        btnFakeFalso.classList.add('btn-success');
        
        fakeFeedback.innerHTML = "🎯 <strong>¡Excelente detector!</strong> Identificaste las señales rojas de desinformación: uso excesivo de mayúsculas, signos de exclamación exagerados, promesas milagrosas sin sustento científico y una cuenta no verificada urgiendo a compartir. <br><br><strong>+100 XP ganados. ¡Medalla desbloqueada!</strong>";
        fakeFeedback.className = "quiz-feedback success";
        audio.playSuccess();
        addXp(100);
        unlockBadge('badge-verificacion');
        fakeFeedback.classList.remove('hidden');
    });

    btnFakeVerdadero.addEventListener('click', () => {
        btnFakeFalso.disabled = true;
        btnFakeVerdadero.disabled = true;
        btnFakeVerdadero.classList.add('btn-danger');
        
        fakeFeedback.innerHTML = "❌ <strong>¡Has caído en la trampa!</strong> Mensajes sobre curas milagrosas urgiendo a 'compartir antes de borrar' son típicos engaños emocionales de desinformación. Aplica siempre el método L.E.E.R.<br><br>¡Despierta tu atención en la próxima misión!";
        fakeFeedback.className = "quiz-feedback error";
        audio.playError();
        fakeFeedback.classList.remove('hidden');
    });

    // --- MÓDULO 3: SIMULADOR DE CHAT PHISHING ---
    const chatOptions = document.querySelectorAll('.btn-chat-option');
    chatOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            const choice = opt.getAttribute('data-choice');
            const chatBox = document.getElementById('chat-box');
            const chatOptionsBlock = document.getElementById('chat-options');
            const chatFeedback = document.getElementById('chat-feedback');
            
            // Ocultar botones de opción para simular que el usuario envió el mensaje
            chatOptionsBlock.classList.add('hidden');
            
            if (choice === "3") {
                // Opción Correcta (Ignorar y reportar)
                appendChatMessage(chatBox, 'Tú', 'No voy a caer. Esto es una estafa. Reportaré este perfil de inmediato.', 'outgoing');
                audio.playSuccess();
                
                setTimeout(() => {
                    appendChatMessage(chatBox, 'Sistema', '🚫 Cuenta bloqueada y reportada con éxito por seguridad.', 'incoming');
                    chatFeedback.innerHTML = "🎯 <strong>¡Perfecto!</strong> Al ignorar el enlace fraudulento y denunciar la cuenta, salvaste tu identidad y evitaste que el estafador siga pescando (Phishing) a otros compañeros. <br><br><strong>+150 XP ganados. ¡Medalla desbloqueada!</strong>";
                    chatFeedback.className = "quiz-feedback success";
                    chatFeedback.classList.remove('hidden');
                    addXp(150);
                    unlockBadge('badge-ciberseguridad');
                }, 1000);
            } else {
                // Opción Incorrecta
                const text = choice === "1" ? "Ok, voy a dar clic al link para salvar mi cuenta..." : "¿Por qué me quieren borrar la cuenta? ¡Ustedes no son nadie!";
                appendChatMessage(chatBox, 'Tú', text, 'outgoing');
                audio.playError();
                
                setTimeout(() => {
                    if (choice === "1") {
                        appendChatMessage(chatBox, 'Sistema', '❌ ERROR: Tu cuenta ha sido comprometida. El hacker robó tu sesión.', 'incoming');
                        chatFeedback.innerHTML = "❌ <strong>¡Riesgo Máximo!</strong> Nunca inicies sesión en enlaces externos enviados por desconocidos. Te acaban de robar la cuenta y tu contraseña.<br><br>Busca ayuda con un docente para saber cómo recuperar tu seguridad.";
                    } else {
                        appendChatMessage(chatBox, 'Sistema', '⚠️ Envía la clave rápido o borramos la cuenta hoy.', 'incoming');
                        chatFeedback.innerHTML = "❌ <strong>Alerta.</strong> Discutir con el atacante no sirve de nada. Solo valida que tu cuenta está activa y seguirán presionándote. La respuesta correcta era reportar y bloquear sin interactuar.";
                    }
                    chatFeedback.className = "quiz-feedback error";
                    chatFeedback.classList.remove('hidden');
                }, 1000);
            }
        });
    });

    // --- CHECKLIST AJUSTES DE SEGURIDAD (MÓDULO 3) ---
    const checkBoxes = document.querySelectorAll('.cyber-check');
    const btnReclamarShield = document.getElementById('btn-reclamar-shield');
    
    checkBoxes.forEach(chk => {
        chk.addEventListener('change', () => {
            audio.playTone(600, 0.05, 'triangle');
            const allChecked = Array.from(checkBoxes).every(c => c.checked);
            if (allChecked) {
                btnReclamarShield.classList.remove('hidden');
            } else {
                btnReclamarShield.classList.add('hidden');
            }
        });
    });

    btnReclamarShield.addEventListener('click', () => {
        if (markActivityCompleted('ajustes_privacidad_3')) {
            audio.playSuccess();
            addXp(100);
            btnReclamarShield.disabled = true;
            btnReclamarShield.textContent = "Escudo configurado ✔️";
        }
    });

    // --- MÓDULO 4: FORMULARIO PROYECTO FINAL ---
    const projectForm = document.getElementById('project-form');
    projectForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const team = document.getElementById('team-names').value.trim();
        const link = document.getElementById('project-link').value.trim();
        const feedback = document.getElementById('project-feedback');
        
        if (team === "" || link === "") {
            audio.playError();
            alert("Por favor rellena todos los campos.");
            return;
        }

        // Simular envío de datos a base de datos escolar
        audio.playSuccess();
        feedback.innerHTML = `🏆 <strong>¡Felicitaciones Equipo!</strong> Proyecto recibido de manera exitosa.<br><strong>Integrantes:</strong> ${team}<br><strong>Enlace Canva:</strong> <a href="${link}" target="_blank" style="color:var(--neon-teal)">Ver Infografía</a><br><br>El profesor revisará su infografía y recibirán su nota en el aula. <br><br><strong>+200 XP ganados. ¡Medalla Suprema Desbloqueada!</strong>`;
        feedback.className = "quiz-feedback success";
        feedback.classList.remove('hidden');
        
        projectForm.querySelector('button[type="submit"]').disabled = true;
        
        addXp(200);
        unlockBadge('badge-legendario');
    });

    // --- CELEBRACIÓN MODAL CLOSE ---
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalActionBtn = document.getElementById('modal-action-btn');
    const modal = document.getElementById('achievement-modal');

    const closeModal = () => {
        audio.playClick();
        modal.classList.add('hidden');
    };

    modalCloseBtn.addEventListener('click', closeModal);
    modalActionBtn.addEventListener('click', closeModal);
}

// Agregar mensaje en simulador de chat
function appendChatMessage(container, sender, text, type) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type}`;
    msgDiv.innerHTML = `<p><strong>${sender}:</strong> ${text}</p>`;
    container.appendChild(msgDiv);
    container.scrollTop = container.scrollHeight;
}

// Registrar actividad completada para evitar duplicar puntos
function markActivityCompleted(activityId) {
    if (gameState.completedActivities.includes(activityId)) {
        return false;
    }
    gameState.completedActivities.push(activityId);
    saveGame();
    return true;
}

// Lógica de Ganancia de XP y Subida de Nivel
function addXp(amount) {
    const oldXp = gameState.xp;
    gameState.xp = Math.min(gameState.xp + amount, MAX_XP);
    
    // Calcular nivel (100 XP por nivel, máximo Nivel 3)
    let newLevel = 1;
    if (gameState.xp >= 400) {
        newLevel = 3;
    } else if (gameState.xp >= 150) {
        newLevel = 2;
    }

    const levelUp = newLevel > gameState.level;
    gameState.level = newLevel;
    
    saveGame();
    updateUI();

    if (levelUp) {
        setTimeout(() => {
            triggerCelebration('👑 ¡SUBISTE DE NIVEL!', `¡Excelente entrenamiento! Has alcanzado el Nivel ${newLevel} de Cyber-Héroe. Sigue blindando tu mente digital.`, '👾');
            audio.playLevelUp();
        }, 600);
    }
}

// Desbloquear medallas
function unlockBadge(badgeId) {
    if (gameState.unlockedBadges.includes(badgeId)) return;
    
    gameState.unlockedBadges.push(badgeId);
    saveGame();
    updateUI();

    const badgeData = {
        'badge-diagnostico': { title: 'Recluta Iniciado', icon: '📋' },
        'badge-huella': { title: 'Huella Limpia', icon: '🛡' },
        'badge-verificacion': { title: 'Detective Antimentiras', icon: '🔍' },
        'badge-ciberseguridad': { title: 'Escudo Antihackers', icon: '👾' },
        'badge-legendario': { title: 'Cyber-Héroe Legendario', icon: '👑' }
    };

    const currentBadge = badgeData[badgeId];
    if (currentBadge) {
        setTimeout(() => {
            triggerCelebration('🏆 ¡MEDALLA GANADA!', `Has desbloqueado la medalla "${currentBadge.title}" de forma permanente.`, currentBadge.icon);
        }, 200);
    }
}

// Lanzar popup de celebración
function triggerCelebration(title, message, icon) {
    const modal = document.getElementById('achievement-modal');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-message').textContent = message;
    document.getElementById('modal-badge-icon').textContent = icon;
    modal.classList.remove('hidden');
}

// Actualizar elementos visuales basados en el estado
function updateUI() {
    // XP e indicador de nivel
    document.getElementById('player-level').textContent = gameState.level;
    document.getElementById('xp-display').textContent = `${gameState.xp} / ${MAX_XP} XP`;
    
    const percentage = (gameState.xp / MAX_XP) * 100;
    document.getElementById('xp-progress-bar').style.width = `${percentage}%`;

    // Actualizar visual de las insignias desbloqueadas
    gameState.unlockedBadges.forEach(badgeId => {
        const badgeEl = document.getElementById(badgeId);
        if (badgeEl) {
            badgeEl.classList.remove('locked');
            badgeEl.classList.add('unlocked');
            const statusLabel = badgeEl.querySelector('.status-label');
            if (statusLabel) statusLabel.textContent = "Desbloqueada";
        }
    });

    // Si ya completó actividades, desactivar o ajustar UI correspondiente
    if (gameState.completedActivities.includes('reto_huella_1')) {
        const btn = document.getElementById('btn-reclamar-reto1');
        if (btn) {
            btn.disabled = true;
            btn.textContent = "Reto completado ✔️";
        }
        const resultsSim = document.getElementById('search-results-sim');
        if (resultsSim) resultsSim.classList.remove('hidden');
    }

    if (gameState.completedActivities.includes('ajustes_privacidad_3')) {
        const btn = document.getElementById('btn-reclamar-shield');
        if (btn) {
            btn.disabled = true;
            btn.textContent = "Escudo configurado ✔️";
            btn.classList.remove('hidden');
        }
        // Marcar checkboxes
        const checkBoxes = document.querySelectorAll('.cyber-check');
        checkBoxes.forEach(c => c.checked = true);
    }
}
