// --- 1. UI Logic & Animations ---

document.addEventListener('DOMContentLoaded', () => {
    // Tab switching
    const navBtns = document.querySelectorAll('.nav-btn');
    const panels = document.querySelectorAll('.glass-panel');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active from all
            navBtns.forEach(b => b.classList.remove('active'));
            panels.forEach(p => {
                p.classList.remove('active');
            });

            // Add active to clicked
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');
            
            // Sound effect simulation
            playClickSound();
        });
    });

    // File input visual feedback
    const fileInput = document.getElementById('attachment');
    const fileNameDisplay = document.getElementById('file-name');
    if(fileInput) {
        fileInput.addEventListener('change', function() {
            if(this.files && this.files.length > 0) {
                fileNameDisplay.textContent = this.files[0].name;
                fileNameDisplay.style.color = '#fff';
            } else {
                fileNameDisplay.textContent = 'ĐÍNH KÈM KÝ ỨC (Tùy chọn)';
                fileNameDisplay.style.color = '';
            }
        });
    }

    // Forms submission visual
    document.getElementById('passenger-form').addEventListener('submit', (e) => {
        e.preventDefault();
        playClickSound();
        alert('Phần này là cơ sở (Base). Bạn có thể tự mở rộng lấy Data giống form dưới.');
    });
    
    document.getElementById('time-message-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        playClickSound();
        
        const senderName = document.getElementById('fullName').value || 'Hành Khách Ẩn Danh';
        const senderEmail = document.getElementById('email').value || 'test@test.com'; // Cho DEMO nhanh, thực tế nên gộp 2 form
        const years = document.getElementById('targetYears').value;
        const message = document.getElementById('message').value;

        // Bật nút ảo
        const btn = document.querySelector('.lock-btn span');
        btn.innerText = 'ĐANG VẬN CHUYỂN...';

        try {
            const res = await fetch('/api/capsules', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ senderName, senderEmail, message, years })
            });
            const data = await res.json();
            
            if(data.success) {
                alert(`Băng ghi thời gian đã được khóa vô Lõi DB! Hệ thống vừa gửi mail Xác Nhận tới ${senderEmail}.`);
            } else {
                alert('Tín hiệu hỏng do Lõi Động Cơ hỏng (Coi bộ lỗi server)');
            }
        } catch (error) {
            alert('Lỗi kết nối tới Lõi Dữ Liệu!');
        }
        btn.innerText = 'KHÓA KHÔNG GIAN';
        
    });

    // Audio context cho âm thanh click (Micro-interactions)
    let audioCtx;
    
    function initAudio() {
        if(!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
    }

    function playClickSound() {
        initAudio();
        if(audioCtx.state === 'suspended') audioCtx.resume();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(800, audioCtx.currentTime); // high pitch beep
        oscillator.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.1);
        
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        oscillator.start();
        oscillator.stop(audioCtx.currentTime + 0.1);
    }
    
    // Hover sounds for buttons
    const buttons = document.querySelectorAll('button');
    buttons.forEach(btn => {
        btn.addEventListener('mouseenter', () => {
            initAudio();
            if(audioCtx.state === 'suspended') audioCtx.resume();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(300, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.02, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.05);
        });
    });
});


// --- 2. Three.js Space Background Scene ---

const canvas = document.getElementById('bg-canvas');
const scene = new THREE.Scene();

// Camera setup
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 5;

// Renderer setup
const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

// Create Particles (Stars / Time Dust)
const geometry = new THREE.BufferGeometry();
const particlesCount = 2000;
const posArray = new Float32Array(particlesCount * 3);

for(let i = 0; i < particlesCount * 3; i++) {
    // Spread particles randomly between -10 and 10
    posArray[i] = (Math.random() - 0.5) * 20; 
}

geometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));

// Particle Material
const material = new THREE.PointsMaterial({
    size: 0.02,
    color: 0x00f3ff, // Neon blue
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending
});

// Particle Mesh
const particlesMesh = new THREE.Points(geometry, material);
scene.add(particlesMesh);

// Mouse Interaction
let mouseX = 0;
let mouseY = 0;

document.addEventListener('mousemove', (event) => {
    mouseX = (event.clientX / window.innerWidth) * 2 - 1;
    mouseY = -(event.clientY / window.innerHeight) * 2 + 1;
});

// Animation Loop
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const elapsedTime = clock.getElapsedTime();
    
    // Slowly rotate the particle sphere to simulate space drift
    particlesMesh.rotation.y = elapsedTime * 0.05;
    particlesMesh.rotation.x = elapsedTime * 0.02;

    // React to mouse movement for dynamic feel - simple parallax
    camera.position.x += (mouseX * 0.5 - camera.position.x) * 0.05;
    camera.position.y += (mouseY * 0.5 - camera.position.y) * 0.05;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
}

animate();

// Handle Window Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
