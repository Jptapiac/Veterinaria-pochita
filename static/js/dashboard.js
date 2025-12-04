// dashboard.js - Gestión del dashboard
document.addEventListener('DOMContentLoaded', async function() {
    // Verificar autenticación
    requireAuth();
    
    // Obtener datos del usuario
    let userData = getUserData();
    if (!userData) {
        userData = await getCurrentUser();
    }
    
    if (!userData) {
        logout();
        return;
    }
    
    // Actualizar información del usuario en la UI
    document.getElementById('user-name').textContent = userData.first_name + ' ' + userData.last_name;
    document.getElementById('user-role').textContent = userData.role;
    
    // Configurar menú según rol
    setupMenuByRole(userData.role);
    
    // Ocultar elementos según rol
    if (userData.role === 'CLIENTE') {
        // Clientes: ocultar productos
        const productsBtn = document.querySelector('button[data-section="products"]');
        if (productsBtn) {
            productsBtn.style.display = 'none';
        }
        const productsStat = document.querySelector('#stat-products').closest('.col-md-3');
        if (productsStat) {
            productsStat.style.display = 'none';
        }
    } else if (userData.role === 'VETERINARIO') {
        // Veterinarios: NO pueden agendar citas ni ver productos
        // Ocultar botón de agendar citas usando ID específico
        const scheduleBtn = document.getElementById('btn-agendar-cita');
        if (scheduleBtn) {
            scheduleBtn.style.display = 'none';
            scheduleBtn.classList.add('d-none');
        }
        
        // También verificar por otros selectores por si acaso
        const scheduleBtnAlt = document.querySelector('a[href="/calendario/"]');
        if (scheduleBtnAlt && scheduleBtnAlt !== scheduleBtn) {
            scheduleBtnAlt.style.display = 'none';
            scheduleBtnAlt.classList.add('d-none');
        }
        
        // Ocultar botón de productos
        const productsBtn = document.getElementById('btn-ver-productos') || document.querySelector('button[data-section="products"]');
        if (productsBtn) {
            productsBtn.style.display = 'none';
            productsBtn.classList.add('d-none');
        }
        
        // Ocultar estadística de productos
        const productsStat = document.querySelector('#stat-products');
        if (productsStat) {
            const productsStatCard = productsStat.closest('.col-md-3');
            if (productsStatCard) {
                productsStatCard.style.display = 'none';
            }
        }
        
        // Cambiar texto del botón de mascotas
        const petsBtn = document.getElementById('btn-ver-mascotas') || document.querySelector('button[data-section="pets"]');
        if (petsBtn) {
            petsBtn.innerHTML = '<i class="fas fa-file-medical"></i> Ver Fichas Médicas';
        }
    }
    
    // Cargar próximas citas
    loadUpcomingAppointments();
    
    // Si es recepcionista o veterinario, cargar estadísticas
    if (userData.role === 'RECEPCIONISTA' || userData.role === 'VETERINARIO') {
        document.getElementById('stats-section').classList.remove('d-none');
        loadStatistics();
    }
    
    // Configurar logout
    document.getElementById('logout-btn').addEventListener('click', (e) => {
        e.preventDefault();
        logout();
    });
    
    // Navegación entre secciones
    setupSectionNavigation();
});

function setupMenuByRole(role) {
    // Mostrar/ocultar elementos del menú según el rol
    const menuCalendar = document.getElementById('menu-calendar');
    const menuPets = document.getElementById('menu-pets');
    const menuAppointments = document.getElementById('menu-appointments');
    const menuProducts = document.getElementById('menu-products');
    
    if (role === 'CLIENTE') {
        // Los clientes ven: calendario, mascotas, citas
        // NO ven productos
        if (menuProducts) menuProducts.style.display = 'none';
    } else if (role === 'VETERINARIO') {
        // Los veterinarios SOLO ven: sus citas asignadas y fichas médicas
        // NO pueden: agendar citas, gestionar productos, ver calendario completo
        if (menuCalendar) menuCalendar.style.display = 'none';
        if (menuProducts) menuProducts.style.display = 'none';
        
        // Cambiar texto de "Mis Citas" a "Mi Agenda"
        if (menuAppointments) {
            menuAppointments.querySelector('.nav-link').innerHTML = '<i class="fas fa-clock"></i> Mi Agenda';
        }
        
        // Cambiar texto de "Mis Mascotas" a "Fichas Médicas"
        if (menuPets) {
            menuPets.querySelector('.nav-link').innerHTML = '<i class="fas fa-file-medical"></i> Fichas Médicas';
        }
    } else if (role === 'RECEPCIONISTA') {
        // Los recepcionistas pueden: agendar citas, reprogramar, gestionar calendario
        // Ven todo incluyendo productos
    }
}

async function loadUpcomingAppointments() {
    const container = document.getElementById('upcoming-appointments');
    showLoading('upcoming-appointments');
    
    try {
        const response = await authenticatedFetch('/api/appointments/?ordering=appointment_date,appointment_time');
        
        if (response.ok) {
            const data = await response.json();
            const appointments = data.results || data;
            
            if (appointments.length === 0) {
                container.innerHTML = '<p class="text-muted">No hay citas próximas</p>';
                return;
            }
            
            const userData = getUserData();
            const isVet = userData.role === 'VETERINARIO';
            
            // Filtrar citas según el rol
            let upcomingAppointments;
            if (isVet) {
                // Veterinarios ven todas sus citas (incluyendo atendidas para ver historial)
                upcomingAppointments = appointments
                    .filter(apt => apt.status !== 'CANCELADA')
                    .slice(0, 5);
            } else {
                // Otros roles ven solo próximas (no canceladas ni atendidas)
                upcomingAppointments = appointments
                    .filter(apt => apt.status !== 'CANCELADA' && apt.status !== 'ATENDIDA')
                    .slice(0, 5);
            }
            
            if (upcomingAppointments.length === 0) {
                container.innerHTML = '<p class="text-muted">No hay citas próximas</p>';
                return;
            }
            
            container.innerHTML = upcomingAppointments.map(apt => `
                <div class="list-group-item appointment-card status-${apt.status.toLowerCase()}">
                    <div class="d-flex justify-content-between align-items-start">
                        <div>
                            <h6 class="mb-1">
                                <i class="fas fa-paw text-primary"></i> ${apt.pet_name}
                            </h6>
                            ${isVet ? `
                                <p class="mb-1 text-muted small">
                                    <i class="fas fa-user"></i> ${apt.client_name}
                                </p>
                            ` : ''}
                            <p class="mb-1 text-muted small">
                                <i class="fas fa-calendar"></i> ${formatDateShort(apt.appointment_date)} 
                                <i class="fas fa-clock ms-2"></i> ${formatTime(apt.appointment_time)}
                            </p>
                            ${!isVet ? `
                                <p class="mb-0 small">
                                    <i class="fas fa-user-md"></i> ${apt.veterinarian_name || 'Por asignar'}
                                </p>
                            ` : ''}
                        </div>
                        <div>
                            ${getStatusBadge(apt.status)}
                            ${isVet && apt.status === 'CONFIRMADA' ? `
                                <div class="mt-2">
                                    <button class="btn btn-sm btn-success" onclick="attendAppointment(${apt.id})">
                                        <i class="fas fa-check"></i> Marcar como Atendida
                                    </button>
                                </div>
                            ` : ''}
                            ${isVet && apt.status === 'ATENDIDA' ? `
                                <div class="mt-2">
                                    <span class="badge bg-info">
                                        <i class="fas fa-check-circle"></i> Atendida
                                    </span>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `).join('');
        } else {
            container.innerHTML = '<p class="text-danger">Error al cargar las citas</p>';
        }
    } catch (error) {
        console.error('Error loading appointments:', error);
        container.innerHTML = '<p class="text-danger">Error al cargar las citas</p>';
    }
}

async function loadStatistics() {
    try {
        // Cargar estadísticas de citas
        const appointmentsResponse = await authenticatedFetch('/api/appointments/?ordering=-appointment_date');
        if (appointmentsResponse.ok) {
            const appointmentsData = await appointmentsResponse.json();
            const appointments = appointmentsData.results || appointmentsData;
            
            // Contar citas de hoy
            const today = new Date().toISOString().split('T')[0];
            const todayAppointments = appointments.filter(apt => apt.appointment_date === today);
            document.getElementById('stat-appointments').textContent = todayAppointments.length;
            
            // Contar pendientes
            const pending = appointments.filter(apt => apt.status === 'PENDIENTE');
            document.getElementById('stat-pending').textContent = pending.length;
        }
        
        // Cargar estadísticas de mascotas
        const petsResponse = await authenticatedFetch('/api/pets/');
        if (petsResponse.ok) {
            const petsData = await petsResponse.json();
            const pets = petsData.results || petsData;
            document.getElementById('stat-pets').textContent = pets.length;
        }
        
        // Cargar estadísticas de productos
        const productsResponse = await authenticatedFetch('/api/products/');
        if (productsResponse.ok) {
            const productsData = await productsResponse.json();
            const products = productsData.results || productsData;
            document.getElementById('stat-products').textContent = products.length;
        }
    } catch (error) {
        console.error('Error loading statistics:', error);
    }
}

function setupSectionNavigation() {
    // Navegación entre secciones del dashboard
    const navLinks = document.querySelectorAll('[data-section]');
    
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.getAttribute('data-section');
            
            // Actualizar título
            const titles = {
                'pets': '<i class="fas fa-paw"></i> Mis Mascotas',
                'appointments': '<i class="fas fa-clock"></i> Mis Citas',
                'products': '<i class="fas fa-shopping-bag"></i> Productos',
                'profile': '<i class="fas fa-user"></i> Mi Perfil'
            };
            
            document.getElementById('page-title').innerHTML = titles[section] || 'Dashboard';
            
            // Cargar contenido de la sección
            loadSection(section);
            
            // Actualizar enlaces activos
            document.querySelectorAll('.sidebar .nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });
}

function loadSection(section) {
    const contentArea = document.getElementById('content-area');
    
    switch(section) {
        case 'pets':
            loadPetsSection(contentArea);
            break;
        case 'appointments':
            loadAppointmentsSection(contentArea);
            break;
        case 'products':
            loadProductsSection(contentArea);
            break;
        case 'profile':
            loadProfileSection(contentArea);
            break;
    }
}

async function loadPetsSection(container) {
    container.innerHTML = '<div class="text-center py-5"><div class="spinner-border"></div></div>';
    
    const userData = getUserData();
    
    try {
        const response = await authenticatedFetch('/api/pets/');
        
        if (response.ok) {
            const data = await response.json();
            const pets = data.results || data;
            
            if (pets.length === 0) {
                const noDataMessage = userData.role === 'VETERINARIO' 
                    ? 'No hay mascotas con fichas médicas asignadas'
                    : 'No tienes mascotas registradas';
                    
                container.innerHTML = `
                    <div class="text-center py-5">
                        <i class="fas fa-paw fa-3x text-muted mb-3"></i>
                        <p class="text-muted">${noDataMessage}</p>
                        ${userData.role === 'CLIENTE' ? `
                            <button class="btn btn-primary" onclick="showAddPetModal()">
                                <i class="fas fa-plus"></i> Agregar Mascota
                            </button>
                        ` : ''}
                    </div>
                `;
                return;
            }
            
            const sectionTitle = userData.role === 'VETERINARIO' ? 'Fichas Médicas' : 'Mis Mascotas';
            const showAddButton = userData.role === 'CLIENTE';
            
            container.innerHTML = `
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <h4>${sectionTitle}</h4>
                    ${showAddButton ? `
                        <button class="btn btn-primary" onclick="showAddPetModal()">
                            <i class="fas fa-plus"></i> Agregar Mascota
                        </button>
                    ` : ''}
                </div>
                <div class="row g-4">
                    ${pets.map(pet => `
                        <div class="col-md-4">
                            <div class="card pet-card h-100">
                                <div class="card-body">
                                    <div class="text-center mb-3">
                                        ${pet.photo ? 
                                            `<img src="${pet.photo}" class="rounded-circle" style="width: 100px; height: 100px; object-fit: cover;">` :
                                            `<i class="fas fa-${pet.species === 'PERRO' ? 'dog' : 'cat'} fa-4x text-primary"></i>`
                                        }
                                    </div>
                                    <h5 class="card-title text-center">${pet.name}</h5>
                                    <p class="text-center text-muted">${pet.species} ${pet.breed ? `- ${pet.breed}` : ''}</p>
                                    ${userData.role !== 'VETERINARIO' ? `
                                        <ul class="list-unstyled small">
                                            <li><strong>Sexo:</strong> ${pet.gender}</li>
                                            ${pet.age ? `<li><strong>Edad:</strong> ${pet.age} años</li>` : ''}
                                            ${pet.weight ? `<li><strong>Peso:</strong> ${pet.weight} kg</li>` : ''}
                                            ${pet.owner_name ? `<li><strong>Dueño:</strong> ${pet.owner_name}</li>` : ''}
                                        </ul>
                                    ` : `
                                        <ul class="list-unstyled small">
                                            <li><strong>Dueño:</strong> ${pet.owner_name || 'No especificado'}</li>
                                            <li><strong>Especie:</strong> ${pet.species}</li>
                                        </ul>
                                    `}
                                    ${userData.role !== 'CLIENTE' ? `
                                        <div class="d-grid gap-2">
                                            <button class="btn btn-sm btn-outline-primary" onclick="viewPetHistory(${pet.id})">
                                                <i class="fas fa-history"></i> Ver Historial Médico
                                            </button>
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading pets:', error);
        container.innerHTML = '<p class="text-danger">Error al cargar la información</p>';
    }
}

async function loadAppointmentsSection(container) {
    container.innerHTML = '<div class="text-center py-5"><div class="spinner-border"></div></div>';
    
    const userData = getUserData();
    const isVet = userData.role === 'VETERINARIO';
    const isReceptionist = userData.role === 'RECEPCIONISTA';
    
    try {
        const response = await authenticatedFetch('/api/appointments/');
        
        if (response.ok) {
            const data = await response.json();
            const appointments = data.results || data;
            
            const sectionTitle = isVet ? 'Mi Agenda' : 'Mis Citas';
            
            // Separar citas por estado para veterinarios
            let appointmentsToShow = appointments;
            if (isVet) {
                // Ordenar: confirmadas primero, luego atendidas, luego otras
                appointmentsToShow = appointments.sort((a, b) => {
                    if (a.status === 'CONFIRMADA' && b.status !== 'CONFIRMADA') return -1;
                    if (a.status !== 'CONFIRMADA' && b.status === 'CONFIRMADA') return 1;
                    if (a.status === 'ATENDIDA' && b.status !== 'ATENDIDA') return -1;
                    if (a.status !== 'ATENDIDA' && b.status === 'ATENDIDA') return 1;
                    return 0;
                });
            }
            
            container.innerHTML = `
                <h4 class="mb-4">${sectionTitle}</h4>
                ${appointmentsToShow.length === 0 ? 
                    `<p class="text-muted">${isVet ? 'No tienes citas asignadas' : 'No tienes citas registradas'}</p>` :
                    `<div class="list-group">
                        ${appointmentsToShow.map(apt => `
                            <div class="list-group-item appointment-card status-${apt.status.toLowerCase()}">
                                <div class="row align-items-center">
                                    <div class="col-md-8">
                                        <h6><i class="fas fa-paw"></i> ${apt.pet_name}</h6>
                                        ${isVet || isReceptionist ? `
                                            <p class="mb-1 small">
                                                <strong>Cliente:</strong> ${apt.client_name}
                                            </p>
                                        ` : ''}
                                        <p class="mb-1 small">
                                            <strong>Fecha:</strong> ${formatDate(apt.appointment_date)} 
                                            <strong>Hora:</strong> ${formatTime(apt.appointment_time)}
                                        </p>
                                        ${!isVet ? `
                                            <p class="mb-1 small">
                                                <strong>Veterinario:</strong> ${apt.veterinarian_name || 'Por asignar'}
                                            </p>
                                        ` : ''}
                                        <p class="mb-0 small text-muted">${apt.reason}</p>
                                    </div>
                                    <div class="col-md-4 text-end">
                                        ${getStatusBadge(apt.status)}
                                        ${!isVet && apt.status !== 'CANCELADA' && apt.status !== 'ATENDIDA' ? `
                                            <div class="mt-2">
                                                ${isReceptionist ? `
                                                    <button class="btn btn-sm btn-warning" onclick="rescheduleAppointment(${apt.id})">
                                                        <i class="fas fa-calendar"></i> Reprogramar
                                                    </button>
                                                    <button class="btn btn-sm btn-danger" onclick="cancelAppointment(${apt.id})">
                                                        <i class="fas fa-times"></i> Cancelar
                                                    </button>
                                                ` : `
                                                    <button class="btn btn-sm btn-warning" onclick="rescheduleAppointment(${apt.id})">
                                                        <i class="fas fa-calendar"></i> Reprogramar
                                                    </button>
                                                    <button class="btn btn-sm btn-danger" onclick="cancelAppointment(${apt.id})">
                                                        <i class="fas fa-times"></i> Cancelar
                                                    </button>
                                                `}
                                            </div>
                                        ` : ''}
                                        ${isVet && apt.status === 'CONFIRMADA' ? `
                                            <div class="mt-2">
                                                <button class="btn btn-sm btn-success" onclick="attendAppointment(${apt.id})">
                                                    <i class="fas fa-check-circle"></i> Marcar como Atendida
                                                </button>
                                            </div>
                                        ` : ''}
                                        ${isVet && apt.status === 'ATENDIDA' ? `
                                            <div class="mt-2">
                                                <span class="badge bg-info">
                                                    <i class="fas fa-check-double"></i> Ya Atendida
                                                </span>
                                            </div>
                                        ` : ''}
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>`
                }
            `;
        }
    } catch (error) {
        console.error('Error loading appointments:', error);
        container.innerHTML = '<p class="text-danger">Error al cargar las citas</p>';
    }
}

function loadProductsSection(container) {
    const userData = getUserData();
    
    // Los clientes no pueden ver productos
    if (userData.role === 'CLIENTE') {
        container.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle"></i> 
                No tienes permisos para ver productos.
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <h4 class="mb-4">Productos Disponibles</h4>
        <p class="text-muted">Sección en desarrollo</p>
    `;
}

function loadProfileSection(container) {
    const userData = getUserData();
    
    container.innerHTML = `
        <div class="card">
            <div class="card-body">
                <h4 class="mb-4"><i class="fas fa-user"></i> Mi Perfil</h4>
                <div class="row">
                    <div class="col-md-6">
                        <p><strong>Nombre:</strong> ${userData.first_name} ${userData.last_name}</p>
                        <p><strong>Email:</strong> ${userData.email}</p>
                        <p><strong>Usuario:</strong> ${userData.username}</p>
                        <p><strong>Rol:</strong> ${userData.role}</p>
                    </div>
                    <div class="col-md-6">
                        ${userData.phone ? `<p><strong>Teléfono:</strong> ${userData.phone}</p>` : ''}
                        ${userData.rut ? `<p><strong>RUT:</strong> ${userData.rut}</p>` : ''}
                        ${userData.address ? `<p><strong>Dirección:</strong> ${userData.address}</p>` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Funciones auxiliares
async function viewPetHistory(petId) {
    const userData = getUserData();
    
    // Los clientes NO pueden ver el historial médico
    if (userData.role === 'CLIENTE') {
        showAlert('dashboard-alert', 
            'No tienes permisos para ver el historial médico. Contacta al veterinario para más información.', 
            'warning');
        return;
    }
    
    // Para veterinarios y recepcionistas, cargar historial médico
    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = '<div class="text-center py-5"><div class="spinner-border"></div></div>';
    
    try {
        const response = await authenticatedFetch(`/api/pets/${petId}/history/`);
        
        if (response.ok) {
            const data = await response.json();
            const records = data.results || data;
            
            // Obtener información de la mascota
            const petResponse = await authenticatedFetch(`/api/pets/${petId}/`);
            const petData = await petResponse.json();
            
            contentArea.innerHTML = `
                <div class="d-flex justify-content-between align-items-center mb-4">
                    <h4><i class="fas fa-file-medical"></i> Historial Médico - ${petData.name}</h4>
                    <button class="btn btn-outline-secondary" onclick="loadSection('pets')">
                        <i class="fas fa-arrow-left"></i> Volver
                    </button>
                </div>
                
                ${records.length === 0 ? 
                    `<div class="text-center py-5">
                        <i class="fas fa-file-medical fa-3x text-muted mb-3"></i>
                        <h5 class="text-muted mb-2">No hay registros médicos registrados</h5>
                        <p class="text-muted mb-4">Esta mascota aún no tiene fichas médicas. Puedes crear la primera ficha médica ahora.</p>
                        ${userData.role === 'VETERINARIO' || userData.role === 'RECEPCIONISTA' ? `
                            <button class="btn btn-primary btn-lg" onclick="showCreateMedicalRecordModal(${petId}, '${petData.name}')">
                                <i class="fas fa-plus-circle"></i> Crear Primera Ficha Médica
                            </button>
                        ` : ''}
                    </div>` :
                    `<div class="mb-3 text-end">
                        ${userData.role === 'VETERINARIO' || userData.role === 'RECEPCIONISTA' ? `
                            <button class="btn btn-primary" onclick="showCreateMedicalRecordModal(${petId}, '${petData.name}')">
                                <i class="fas fa-plus"></i> Agregar Ficha Médica
                            </button>
                        ` : ''}
                    </div>
                    <div class="list-group">
                        ${records.map(record => `
                            <div class="list-group-item">
                                <div class="row">
                                    <div class="col-md-8">
                                        <h6><i class="fas fa-calendar"></i> ${formatDate(record.visit_date)}</h6>
                                        <p class="mb-1"><strong>Motivo:</strong> ${record.reason}</p>
                                        <p class="mb-1"><strong>Diagnóstico:</strong> ${record.diagnosis}</p>
                                        <p class="mb-1"><strong>Tratamiento:</strong> ${record.treatment}</p>
                                        ${record.prescription ? `<p class="mb-1"><strong>Prescripción:</strong> ${record.prescription}</p>` : ''}
                                        ${record.weight_at_visit ? `<p class="mb-1"><strong>Peso:</strong> ${record.weight_at_visit} kg</p>` : ''}
                                        ${record.temperature ? `<p class="mb-1"><strong>Temperatura:</strong> ${record.temperature} °C</p>` : ''}
                                        ${record.veterinarian_name ? `<p class="mb-1"><strong>Veterinario:</strong> ${record.veterinarian_name}</p>` : ''}
                                        ${record.notes ? `<p class="mb-1 text-muted"><small>${record.notes}</small></p>` : ''}
                                        ${record.next_visit ? `<p class="mb-0"><strong>Próxima visita:</strong> ${formatDateShort(record.next_visit)}</p>` : ''}
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>`
                }
            `;
        } else {
            contentArea.innerHTML = '<p class="text-danger">Error al cargar el historial médico</p>';
        }
    } catch (error) {
        console.error('Error loading pet history:', error);
        contentArea.innerHTML = '<p class="text-danger">Error al cargar el historial médico</p>';
    }
}

function showCreateMedicalRecordModal(petId, petName) {
    const userData = getUserData();
    
    // Crear modal dinámicamente
    const modalHtml = `
        <div class="modal fade" id="createMedicalRecordModal" tabindex="-1">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header bg-primary text-white">
                        <h5 class="modal-title">
                            <i class="fas fa-file-medical"></i> Nueva Ficha Médica - ${petName}
                        </h5>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div id="medical-record-alert" class="alert d-none" role="alert"></div>
                        
                        <form id="create-medical-record-form">
                            <div class="mb-3">
                                <label class="form-label">Motivo de Consulta *</label>
                                <input type="text" class="form-control" id="medical-reason" required 
                                       placeholder="Ej: Control de salud, Vacunación, etc.">
                            </div>
                            
                            <div class="mb-3">
                                <label class="form-label">Diagnóstico *</label>
                                <textarea class="form-control" id="medical-diagnosis" rows="3" required 
                                          placeholder="Describa el diagnóstico"></textarea>
                            </div>
                            
                            <div class="mb-3">
                                <label class="form-label">Tratamiento *</label>
                                <textarea class="form-control" id="medical-treatment" rows="3" required 
                                          placeholder="Describa el tratamiento aplicado"></textarea>
                            </div>
                            
                            <div class="mb-3">
                                <label class="form-label">Prescripción</label>
                                <textarea class="form-control" id="medical-prescription" rows="2" 
                                          placeholder="Medicamentos o indicaciones (opcional)"></textarea>
                            </div>
                            
                            <div class="row">
                                <div class="col-md-6 mb-3">
                                    <label class="form-label">Peso (kg)</label>
                                    <input type="number" step="0.1" class="form-control" id="medical-weight" 
                                           placeholder="Ej: 10.5">
                                </div>
                                <div class="col-md-6 mb-3">
                                    <label class="form-label">Temperatura (°C)</label>
                                    <input type="number" step="0.1" class="form-control" id="medical-temperature" 
                                           placeholder="Ej: 38.5">
                                </div>
                            </div>
                            
                            <div class="mb-3">
                                <label class="form-label">Próxima Visita</label>
                                <input type="date" class="form-control" id="medical-next-visit">
                            </div>
                            
                            <div class="mb-3">
                                <label class="form-label">Notas Adicionales</label>
                                <textarea class="form-control" id="medical-notes" rows="2" 
                                          placeholder="Observaciones adicionales (opcional)"></textarea>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="save-medical-record-btn">
                            <i class="fas fa-save"></i> Guardar Ficha Médica
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Eliminar modal anterior si existe
    const existingModal = document.getElementById('createMedicalRecordModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar modal al body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Mostrar modal
    const modal = new bootstrap.Modal(document.getElementById('createMedicalRecordModal'));
    modal.show();
    
    // Evento para guardar
    document.getElementById('save-medical-record-btn').addEventListener('click', async () => {
        const recordData = {
            pet: parseInt(petId),
            veterinarian: userData.id,
            reason: document.getElementById('medical-reason').value,
            diagnosis: document.getElementById('medical-diagnosis').value,
            treatment: document.getElementById('medical-treatment').value,
            prescription: document.getElementById('medical-prescription').value || null,
            weight_at_visit: document.getElementById('medical-weight').value || null,
            temperature: document.getElementById('medical-temperature').value || null,
            next_visit: document.getElementById('medical-next-visit').value || null,
            notes: document.getElementById('medical-notes').value || null
        };
        
        // Validaciones
        if (!recordData.reason || !recordData.diagnosis || !recordData.treatment) {
            const alertDiv = document.getElementById('medical-record-alert');
            alertDiv.className = 'alert alert-danger';
            alertDiv.textContent = 'Por favor, complete los campos obligatorios (Motivo, Diagnóstico y Tratamiento).';
            alertDiv.classList.remove('d-none');
            return;
        }
        
        try {
            const response = await authenticatedFetch('/api/pets/medical-records/', {
                method: 'POST',
                body: JSON.stringify(recordData)
            });
            
            if (response.ok) {
                modal.hide();
                showAlert('dashboard-alert', 'Ficha médica creada exitosamente', 'success');
                
                // Recargar el historial
                viewPetHistory(petId);
            } else {
                const errorData = await response.json();
                const alertDiv = document.getElementById('medical-record-alert');
                alertDiv.className = 'alert alert-danger';
                alertDiv.textContent = errorData.detail || errorData.error || 'Error al crear la ficha médica';
                alertDiv.classList.remove('d-none');
            }
        } catch (error) {
            console.error('Error creating medical record:', error);
            const alertDiv = document.getElementById('medical-record-alert');
            alertDiv.className = 'alert alert-danger';
            alertDiv.textContent = 'Error al crear la ficha médica. Por favor, intente nuevamente.';
            alertDiv.classList.remove('d-none');
        }
    });
}

function rescheduleAppointment(appointmentId) {
    // Redirigir a la página de calendario con la cita a reprogramar
    window.location.href = `/calendario/?reschedule=${appointmentId}`;
}

async function cancelAppointment(appointmentId) {
    if (!confirm('¿Está seguro que desea cancelar esta cita?')) {
        return;
    }
    
    try {
        const response = await authenticatedFetch(`/api/appointments/${appointmentId}/cancel/`, {
            method: 'POST'
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // Mensaje principal con información del cliente y mascota
            let cancelMessage = data.message || 'Cita cancelada exitosamente';
            if (data.client && data.pet) {
                cancelMessage = `Cita cancelada para ${data.pet.name} (Cliente: ${data.client.name})`;
            }
            showAlert('dashboard-alert', cancelMessage, 'success');
            
            // Recargar citas
            loadUpcomingAppointments();
            
            // Si había horarios liberados, mostrar mensaje informativo
            if (data.freed_slot) {
                const vetName = data.freed_slot.message.match(/de (.+)$/)?.[1] || 'el veterinario';
                setTimeout(() => {
                    showAlert('dashboard-alert', 
                        `⚠️ Se ha liberado un horario: Dr. ${vetName} - ${formatDateShort(data.freed_slot.date)} ${data.freed_slot.time}`, 
                        'info');
                }, 1500);
            }
        } else {
            const errorData = await response.json();
            const errorMsg = errorData.error || errorData.detail || 'Error al cancelar la cita';
            showAlert('dashboard-alert', errorMsg, 'danger');
        }
    } catch (error) {
        console.error('Error canceling appointment:', error);
        showAlert('dashboard-alert', 'Error al cancelar la cita', 'danger');
    }
}

async function attendAppointment(appointmentId) {
    // Obtener información de la cita
    try {
        const appointmentResponse = await authenticatedFetch(`/api/appointments/${appointmentId}/`);
        
        if (!appointmentResponse.ok) {
            showAlert('dashboard-alert', 'Error al cargar la información de la cita', 'danger');
            return;
        }
        
        const appointment = await appointmentResponse.json();
        
        // Mostrar modal de confirmación y registro médico
        const modalHtml = `
            <div class="modal fade" id="attendAppointmentModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header bg-success text-white">
                            <h5 class="modal-title">
                                <i class="fas fa-check-circle"></i> Marcar Cita como Atendida
                            </h5>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="alert alert-info">
                                <i class="fas fa-info-circle"></i> Al marcar la cita como atendida, la información quedará registrada en el historial médico de la mascota.
                            </div>
                            
                            <div class="mb-3">
                                <h6>Información de la Cita</h6>
                                <p class="mb-1"><strong>Mascota:</strong> ${appointment.pet_name}</p>
                                <p class="mb-1"><strong>Cliente:</strong> ${appointment.client_name}</p>
                                <p class="mb-1"><strong>Fecha:</strong> ${formatDate(appointment.appointment_date)}</p>
                                <p class="mb-1"><strong>Hora:</strong> ${formatTime(appointment.appointment_time)}</p>
                                <p class="mb-0"><strong>Motivo:</strong> ${appointment.reason}</p>
                            </div>
                            
                            <hr>
                            
                            <div class="alert alert-warning">
                                <i class="fas fa-exclamation-triangle"></i> 
                                <strong>Nota:</strong> Puedes registrar la ficha médica después desde "Fichas Médicas".
                            </div>
                            
                            <p class="text-muted">¿Deseas marcar esta cita como atendida?</p>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-success" id="confirm-attend-btn">
                                <i class="fas fa-check"></i> Sí, Marcar como Atendida
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Eliminar modal anterior si existe
        const existingModal = document.getElementById('attendAppointmentModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Agregar modal al body
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        // Mostrar modal
        const modal = new bootstrap.Modal(document.getElementById('attendAppointmentModal'));
        modal.show();
        
        // Evento para confirmar
        document.getElementById('confirm-attend-btn').addEventListener('click', async () => {
            try {
                const response = await authenticatedFetch(`/api/appointments/${appointmentId}/attend/`, {
                    method: 'POST'
                });
                
                if (response.ok) {
                    modal.hide();
                    showAlert('dashboard-alert', 'Cita marcada como atendida exitosamente', 'success');
                    
                    // Recargar citas
                    const container = document.getElementById('content-area');
                    if (container) {
                        loadAppointmentsSection(container);
                    }
                    loadUpcomingAppointments();
                } else {
                    const errorData = await response.json();
                    showAlert('dashboard-alert', errorData.error || 'Error al marcar la cita como atendida', 'danger');
                }
            } catch (error) {
                console.error('Error attending appointment:', error);
                showAlert('dashboard-alert', 'Error al marcar la cita como atendida', 'danger');
            }
        });
        
    } catch (error) {
        console.error('Error loading appointment:', error);
        showAlert('dashboard-alert', 'Error al cargar la información de la cita', 'danger');
    }
}

function showAddPetModal() {
    // Crear modal dinámicamente
    const modalHtml = `
        <div class="modal fade" id="addPetModal" tabindex="-1">
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-paw"></i> Agregar Nueva Mascota
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div id="add-pet-alert" class="alert d-none" role="alert"></div>
                        
                        <form id="add-pet-form">
                            <div class="row">
                                <div class="col-md-6 mb-3">
                                    <label class="form-label">Nombre *</label>
                                    <input type="text" class="form-control" id="new-pet-name" required>
                                </div>
                                <div class="col-md-6 mb-3">
                                    <label class="form-label">Especie *</label>
                                    <select class="form-select" id="new-pet-species" required>
                                        <option value="">Seleccionar...</option>
                                        <option value="PERRO">Perro</option>
                                        <option value="GATO">Gato</option>
                                        <option value="AVE">Ave</option>
                                        <option value="ROEDOR">Roedor</option>
                                        <option value="REPTIL">Reptil</option>
                                        <option value="OTRO">Otro</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div class="row">
                                <div class="col-md-6 mb-3">
                                    <label class="form-label">Raza</label>
                                    <input type="text" class="form-control" id="new-pet-breed">
                                </div>
                                <div class="col-md-6 mb-3">
                                    <label class="form-label">Sexo *</label>
                                    <select class="form-select" id="new-pet-gender" required>
                                        <option value="">Seleccionar...</option>
                                        <option value="MACHO">Macho</option>
                                        <option value="HEMBRA">Hembra</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div class="row">
                                <div class="col-md-4 mb-3">
                                    <label class="form-label">Fecha de Nacimiento</label>
                                    <input type="date" class="form-control" id="new-pet-birth-date">
                                </div>
                                <div class="col-md-4 mb-3">
                                    <label class="form-label">Color</label>
                                    <input type="text" class="form-control" id="new-pet-color">
                                </div>
                                <div class="col-md-4 mb-3">
                                    <label class="form-label">Peso (kg)</label>
                                    <input type="number" step="0.1" class="form-control" id="new-pet-weight">
                                </div>
                            </div>
                            
                            <div class="mb-3">
                                <label class="form-label">Notas</label>
                                <textarea class="form-control" id="new-pet-notes" rows="2"></textarea>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                        <button type="button" class="btn btn-primary" id="save-pet-btn">
                            <i class="fas fa-save"></i> Guardar Mascota
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Eliminar modal anterior si existe
    const existingModal = document.getElementById('addPetModal');
    if (existingModal) {
        existingModal.remove();
    }
    
    // Agregar modal al body
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // Establecer fecha máxima (hoy)
    const birthDateInput = document.getElementById('new-pet-birth-date');
    const today = new Date().toISOString().split('T')[0];
    birthDateInput.setAttribute('max', today);
    
    // Mostrar modal
    const modal = new bootstrap.Modal(document.getElementById('addPetModal'));
    modal.show();
    
    // Evento para guardar
    document.getElementById('save-pet-btn').addEventListener('click', async () => {
        const userData = getUserData();
        
        const petData = {
            name: document.getElementById('new-pet-name').value,
            species: document.getElementById('new-pet-species').value,
            breed: document.getElementById('new-pet-breed').value,
            gender: document.getElementById('new-pet-gender').value,
            birth_date: document.getElementById('new-pet-birth-date').value || null,
            color: document.getElementById('new-pet-color').value,
            weight: document.getElementById('new-pet-weight').value || null,
            notes: document.getElementById('new-pet-notes').value,
            owner: userData.id
        };
        
        // Validaciones
        if (!petData.name || !petData.species || !petData.gender) {
            const alertDiv = document.getElementById('add-pet-alert');
            alertDiv.className = 'alert alert-danger';
            alertDiv.textContent = 'Por favor, complete todos los campos obligatorios.';
            alertDiv.classList.remove('d-none');
            return;
        }
        
        // Validar fecha de nacimiento
        if (petData.birth_date) {
            const birthDate = new Date(petData.birth_date);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            if (birthDate > today) {
                const alertDiv = document.getElementById('add-pet-alert');
                alertDiv.className = 'alert alert-danger';
                alertDiv.textContent = 'La fecha de nacimiento no puede ser futura.';
                alertDiv.classList.remove('d-none');
                return;
            }
        }
        
        try {
            const response = await authenticatedFetch('/api/pets/', {
                method: 'POST',
                body: JSON.stringify(petData)
            });
            
            if (response.ok) {
                modal.hide();
                showAlert('dashboard-alert', 'Mascota agregada exitosamente', 'success');
                
                // Recargar la sección de mascotas
                const container = document.getElementById('content-area');
                loadPetsSection(container);
            } else {
                const errorData = await response.json();
                let errorMessage = 'Error al agregar la mascota. Por favor, verifica los datos.';
                
                if (errorData.name) {
                    errorMessage = errorData.name[0];
                } else if (errorData.non_field_errors) {
                    errorMessage = errorData.non_field_errors[0];
                }
                
                const alertDiv = document.getElementById('add-pet-alert');
                alertDiv.className = 'alert alert-danger';
                alertDiv.textContent = errorMessage;
                alertDiv.classList.remove('d-none');
            }
        } catch (error) {
            console.error('Error adding pet:', error);
            const alertDiv = document.getElementById('add-pet-alert');
            alertDiv.className = 'alert alert-danger';
            alertDiv.textContent = 'Error al agregar la mascota.';
            alertDiv.classList.remove('d-none');
        }
    });
}

