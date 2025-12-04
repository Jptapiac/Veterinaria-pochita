// login.js - Gestión de login y registro
let preRegisteredPetEmail = null;

document.addEventListener('DOMContentLoaded', function() {
    // Si ya está autenticado, redirigir al dashboard
    if (isAuthenticated()) {
        window.location.href = '/dashboard/';
        return;
    }
    
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const registerSubmitBtn = document.getElementById('register-submit');
    const petPreRegForm = document.getElementById('pet-preregister-form');
    const petPreRegSubmitBtn = document.getElementById('pet-prereg-submit');
    
    // Establecer fecha máxima (hoy) para fecha de nacimiento
    const petBirthDateInput = document.getElementById('pet-birth-date');
    if (petBirthDateInput) {
        const today = new Date().toISOString().split('T')[0];
        petBirthDateInput.setAttribute('max', today);
    }
    
    // Login
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            
            try {
                const response = await fetch('/api/auth/login/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ username, password })
                });
                
                if (response.ok) {
                    const data = await response.json();
                    
                    // Guardar tokens
                    saveTokens(data.access, data.refresh);
                    
                    // Obtener datos del usuario
                    await getCurrentUser();
                    
                    showAlert('login-alert', 'Inicio de sesión exitoso', 'success');
                    
                    // Redirigir al dashboard
                    setTimeout(() => {
                        window.location.href = '/dashboard/';
                    }, 1000);
                } else {
                    const errorData = await response.json();
                    let errorMessage = 'Credenciales inválidas';
                    
                    if (errorData.detail) {
                        errorMessage = errorData.detail;
                    }
                    
                    showAlert('login-alert', errorMessage, 'danger');
                }
            } catch (error) {
                console.error('Error during login:', error);
                showAlert('login-alert', 'Error al iniciar sesión. Por favor, intente nuevamente.', 'danger');
            }
        });
    }
    
    // Registro
    if (registerSubmitBtn) {
        registerSubmitBtn.addEventListener('click', async () => {
            const formData = {
                username: document.getElementById('reg-username').value,
                email: document.getElementById('reg-email').value,
                first_name: document.getElementById('reg-first-name').value,
                last_name: document.getElementById('reg-last-name').value,
                rut: document.getElementById('reg-rut').value,
                phone: document.getElementById('reg-phone').value,
                address: document.getElementById('reg-address').value,
                password: document.getElementById('reg-password').value,
                password_confirm: document.getElementById('reg-password-confirm').value,
                role: 'CLIENTE'
            };
            
            // Validaciones
            if (!formData.username || !formData.email || !formData.first_name || 
                !formData.last_name || !formData.password || !formData.password_confirm) {
                showAlert('register-alert', 'Por favor, complete todos los campos obligatorios.', 'danger');
                return;
            }
            
            if (formData.password !== formData.password_confirm) {
                showAlert('register-alert', 'Las contraseñas no coinciden.', 'danger');
                return;
            }
            
            if (formData.password.length < 8) {
                showAlert('register-alert', 'La contraseña debe tener al menos 8 caracteres.', 'danger');
                return;
            }
            
            // Validar RUT si se proporciona
            if (formData.rut && !validateRUT(formData.rut)) {
                showAlert('register-alert', 'El RUT ingresado no es válido.', 'danger');
                return;
            }
            
            try {
                const response = await fetch('/api/auth/register/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(formData)
                });
                
                if (response.ok) {
                    showAlert('register-alert', 'Registro exitoso. Ahora puede iniciar sesión.', 'success');
                    
                    // Cerrar modal después de 2 segundos
                    setTimeout(() => {
                        const modal = bootstrap.Modal.getInstance(document.getElementById('registerModal'));
                        modal.hide();
                        registerForm.reset();
                        
                        // Autocompletar el login
                        document.getElementById('username').value = formData.username;
                    }, 2000);
                } else {
                    const errorData = await response.json();
                    let errorMessage = 'Error al registrarse. Por favor, intente nuevamente.';
                    
                    // Mostrar errores específicos
                    if (errorData.username) {
                        errorMessage = `Usuario: ${errorData.username[0]}`;
                    } else if (errorData.email) {
                        errorMessage = `Email: ${errorData.email[0]}`;
                    } else if (errorData.password) {
                        errorMessage = `Contraseña: ${errorData.password[0]}`;
                    }
                    
                    showAlert('register-alert', errorMessage, 'danger');
                }
            } catch (error) {
                console.error('Error during registration:', error);
                showAlert('register-alert', 'Error al registrarse. Por favor, intente nuevamente.', 'danger');
            }
        });
    }
    
    // Pre-registro de mascota
    if (petPreRegSubmitBtn) {
        petPreRegSubmitBtn.addEventListener('click', async () => {
            const formData = {
                name: document.getElementById('pet-name').value,
                species: document.getElementById('pet-species').value,
                breed: document.getElementById('pet-breed').value,
                gender: document.getElementById('pet-gender').value,
                birth_date: document.getElementById('pet-birth-date').value || null,
                color: document.getElementById('pet-color').value,
                weight: document.getElementById('pet-weight').value || null,
                owner_name: document.getElementById('owner-name').value,
                owner_email: document.getElementById('owner-email').value,
                owner_phone: document.getElementById('owner-phone').value,
                notes: document.getElementById('pet-notes').value
            };
            
            // Validaciones
            if (!formData.name || !formData.species || !formData.gender || !formData.owner_name || !formData.owner_email) {
                showAlert('pet-prereg-alert', 'Por favor, complete todos los campos obligatorios marcados con *.', 'danger');
                return;
            }
            
            // Validar fecha de nacimiento no sea futura
            if (formData.birth_date) {
                const birthDate = new Date(formData.birth_date);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                
                if (birthDate > today) {
                    showAlert('pet-prereg-alert', 'La fecha de nacimiento no puede ser futura.', 'danger');
                    return;
                }
            }
            
            try {
                const response = await fetch('/api/pets/pre-register/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(formData)
                });
                
                if (response.ok) {
                    const data = await response.json();
                    preRegisteredPetEmail = formData.owner_email;
                    
                    showAlert('pet-prereg-alert', 
                        '¡Mascota pre-registrada! Ahora crea tu cuenta con este email.', 
                        'success');
                    
                    // Cerrar modal de pre-registro
                    setTimeout(() => {
                        const petModal = bootstrap.Modal.getInstance(document.getElementById('petPreRegisterModal'));
                        petModal.hide();
                        
                        // Abrir modal de registro con el email prellenado
                        const registerModal = new bootstrap.Modal(document.getElementById('registerModal'));
                        registerModal.show();
                        
                        // Prellenar datos
                        document.getElementById('reg-email').value = formData.owner_email;
                        document.getElementById('reg-first-name').value = formData.owner_name.split(' ')[0];
                        document.getElementById('reg-last-name').value = formData.owner_name.split(' ').slice(1).join(' ');
                        document.getElementById('reg-phone').value = formData.owner_phone;
                        
                        // Mostrar mensaje informativo
                        showAlert('register-alert', 
                            `¡Tu mascota "${formData.name}" está pre-registrada! Al crear tu cuenta se asociará automáticamente.`, 
                            'info');
                    }, 2000);
                } else {
                    const errorData = await response.json();
                    let errorMessage = 'Error al pre-registrar la mascota.';
                    
                    if (errorData.owner_email) {
                        errorMessage = errorData.owner_email[0];
                    }
                    
                    showAlert('pet-prereg-alert', errorMessage, 'danger');
                }
            } catch (error) {
                console.error('Error during pet pre-registration:', error);
                showAlert('pet-prereg-alert', 'Error al pre-registrar la mascota. Por favor, intente nuevamente.', 'danger');
            }
        });
    }
    
    // Formatear RUT mientras se escribe
    const rutInput = document.getElementById('reg-rut');
    if (rutInput) {
        rutInput.addEventListener('blur', function() {
            this.value = formatRUT(this.value);
        });
    }
});

