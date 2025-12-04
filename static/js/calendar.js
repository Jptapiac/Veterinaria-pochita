// calendar.js - Implementación de HU002 y HU006
let currentDate = new Date();
let selectedDate = null;
let selectedSlot = null;
let veterinarians = [];
let calendarData = [];
let rescheduleAppointmentId = null;

document.addEventListener('DOMContentLoaded', async function() {
    // Verificar autenticación
    requireAuth();
    
    // Los veterinarios NO pueden acceder al calendario
    const userData = getUserData();
    if (!userData) {
        userData = await getCurrentUser();
    }
    
    if (userData && userData.role === 'VETERINARIO') {
        showAlert('calendar-alert', 
            'Los veterinarios no pueden gestionar el calendario. Serás redirigido al dashboard.', 
            'warning');
        setTimeout(() => {
            window.location.href = '/dashboard/';
        }, 2000);
        return;
    }
    
    // Verificar si se está reprogramando una cita (HU006)
    const urlParams = new URLSearchParams(window.location.search);
    rescheduleAppointmentId = urlParams.get('reschedule');
    
    if (rescheduleAppointmentId) {
        showAlert('calendar-alert', 
            'Está reprogramando una cita. Seleccione nueva fecha y horario.', 
            'info');
    }
    
    // Cargar veterinarios
    await loadVeterinarians();
    
    // Inicializar calendario
    initializeCalendar();
    
    // Cargar datos del calendario
    await loadCalendarData();
    
    // Event listeners
    setupEventListeners();
    
    // Cargar mascotas del usuario
    await loadUserPets();
});

function initializeCalendar() {
    // Establecer mes actual
    const monthSelector = document.getElementById('month-selector');
    const year = currentDate.getFullYear();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    monthSelector.value = `${year}-${month}`;
    
    updateMonthLabel();
}

function setupEventListeners() {
    // Navegación de mes
    document.getElementById('prev-month').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        updateCalendar();
    });
    
    document.getElementById('next-month').addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        updateCalendar();
    });
    
    document.getElementById('month-selector').addEventListener('change', (e) => {
        const [year, month] = e.target.value.split('-');
        currentDate = new Date(year, month - 1, 1);
        updateCalendar();
    });
    
    // Filtro de veterinario
    document.getElementById('veterinarian-filter').addEventListener('change', () => {
        renderCalendar();
    });
    
    // Formulario de cita
    const appointmentForm = document.getElementById('appointment-form');
    if (appointmentForm) {
        appointmentForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await submitAppointment();
        });
    }
    
    // Botón cancelar formulario
    document.getElementById('cancel-form-btn').addEventListener('click', () => {
        document.getElementById('appointment-form-section').classList.add('d-none');
        selectedSlot = null;
    });
}

async function loadVeterinarians() {
    try {
        const response = await authenticatedFetch('/api/auth/list/');
        
        if (response.ok) {
            const data = await response.json();
            const users = data.results || data;
            veterinarians = users.filter(user => user.role === 'VETERINARIO');
            
            // Llenar select de veterinarios
            const select = document.getElementById('veterinarian-filter');
            veterinarians.forEach(vet => {
                const option = document.createElement('option');
                option.value = vet.id;
                option.textContent = `${vet.first_name} ${vet.last_name}`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading veterinarians:', error);
    }
}

async function loadCalendarData() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const vetFilter = document.getElementById('veterinarian-filter').value;
    
    try {
        let url = `/api/appointments/calendar/monthly/?year=${year}&month=${month}`;
        if (vetFilter) {
            url += `&veterinarian_id=${vetFilter}`;
        }
        
        const response = await authenticatedFetch(url);
        
        if (response.ok) {
            const data = await response.json();
            calendarData = data.calendar || [];
            renderCalendar();
        } else {
            showAlert('calendar-alert', 'Error al cargar el calendario', 'danger');
        }
    } catch (error) {
        console.error('Error loading calendar data:', error);
        showAlert('calendar-alert', 'Error al cargar el calendario', 'danger');
    }
}

function updateCalendar() {
    // Actualizar selector de mes
    const monthSelector = document.getElementById('month-selector');
    const year = currentDate.getFullYear();
    const month = String(currentDate.getMonth() + 1).padStart(2, '0');
    monthSelector.value = `${year}-${month}`;
    
    updateMonthLabel();
    loadCalendarData();
}

function updateMonthLabel() {
    const months = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    
    const label = document.getElementById('current-month-label');
    label.textContent = `${months[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
}

function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    grid.innerHTML = '';
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    // Primer día del mes
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    
    // Ajustar primer día (lunes = 0)
    let startDay = firstDay.getDay() - 1;
    if (startDay === -1) startDay = 6;
    
    // Días del mes anterior
    const prevLastDay = new Date(year, month, 0).getDate();
    for (let i = startDay - 1; i >= 0; i--) {
        const day = prevLastDay - i;
        const cell = createDayCell(day, true, year, month - 1);
        grid.appendChild(cell);
    }
    
    // Días del mes actual
    for (let day = 1; day <= lastDay.getDate(); day++) {
        const cell = createDayCell(day, false, year, month);
        grid.appendChild(cell);
    }
    
    // Días del siguiente mes
    const totalCells = grid.children.length;
    const remainingCells = 35 - totalCells; // 5 semanas * 7 días
    
    for (let day = 1; day <= remainingCells; day++) {
        const cell = createDayCell(day, true, year, month + 1);
        grid.appendChild(cell);
    }
}

function createDayCell(day, otherMonth, year, month) {
    const cell = document.createElement('div');
    cell.className = 'calendar-day';
    
    if (otherMonth) {
        cell.classList.add('other-month');
    }
    
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    // Header del día
    const header = document.createElement('div');
    header.className = 'calendar-day-header';
    header.textContent = day;
    cell.appendChild(header);
    
    // Buscar disponibilidad para esta fecha
    const dayData = calendarData.filter(data => data.date === dateStr);
    
    if (dayData.length > 0 && !otherMonth) {
        const totalAvailable = dayData.reduce((sum, data) => sum + data.available_slots.length, 0);
        const totalOccupied = dayData.reduce((sum, data) => sum + data.occupied_slots.length, 0);
        
        if (totalAvailable > 0) {
            cell.classList.add('has-slots');
            const badge = document.createElement('div');
            badge.className = 'slot-badge badge bg-success';
            badge.textContent = `${totalAvailable} disponibles`;
            cell.appendChild(badge);
        }
        
        if (totalOccupied > 0) {
            const badge = document.createElement('div');
            badge.className = 'slot-badge badge bg-secondary';
            badge.textContent = `${totalOccupied} ocupados`;
            cell.appendChild(badge);
        }
        
        cell.style.cursor = 'pointer';
        cell.addEventListener('click', () => {
            selectDate(dateStr, dayData);
        });
    }
    
    return cell;
}

function selectDate(dateStr, dayData) {
    selectedDate = dateStr;
    
    // Resaltar día seleccionado
    document.querySelectorAll('.calendar-day').forEach(day => {
        day.classList.remove('selected');
    });
    event.currentTarget.classList.add('selected');
    
    // Mostrar horarios disponibles
    displayAvailableSlots(dateStr, dayData);
}

function displayAvailableSlots(dateStr, dayData) {
    const slotsSection = document.getElementById('slots-section');
    const slotsContainer = document.getElementById('available-slots-container');
    const dateLabel = document.getElementById('selected-date-label');
    
    dateLabel.textContent = formatDate(dateStr);
    slotsSection.classList.remove('d-none');
    
    // Agrupar por veterinario
    const slotsByVet = {};
    
    dayData.forEach(data => {
        if (!slotsByVet[data.veterinarian_id]) {
            slotsByVet[data.veterinarian_id] = {
                name: data.veterinarian_name,
                slots: []
            };
        }
        slotsByVet[data.veterinarian_id].slots.push(...data.available_slots);
    });
    
    slotsContainer.innerHTML = '';
    
    if (Object.keys(slotsByVet).length === 0) {
        slotsContainer.innerHTML = '<p class="text-muted">No hay horarios disponibles para esta fecha</p>';
        return;
    }
    
    // Renderizar slots por veterinario
    Object.entries(slotsByVet).forEach(([vetId, vetData]) => {
        if (vetData.slots.length === 0) return;
        
        const vetSection = document.createElement('div');
        vetSection.className = 'col-12 mb-3';
        vetSection.innerHTML = `
            <h6><i class="fas fa-user-md"></i> ${vetData.name}</h6>
            <div class="row g-2">
                ${vetData.slots.map(slot => `
                    <div class="col-md-3">
                        <div class="card time-slot-card" data-slot-id="${slot.id}" 
                             data-vet-id="${vetId}" data-vet-name="${vetData.name}"
                             data-start="${slot.start_time}" data-end="${slot.end_time}">
                            <div class="card-body text-center py-2">
                                <i class="fas fa-clock text-primary"></i>
                                <div>${formatTime(slot.start_time)} - ${formatTime(slot.end_time)}</div>
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
        
        slotsContainer.appendChild(vetSection);
    });
    
    // Event listeners para seleccionar slot
    document.querySelectorAll('.time-slot-card').forEach(card => {
        card.addEventListener('click', () => {
            selectTimeSlot(card);
        });
    });
}

function selectTimeSlot(card) {
    // Resaltar slot seleccionado
    document.querySelectorAll('.time-slot-card').forEach(c => {
        c.classList.remove('selected');
    });
    card.classList.add('selected');
    
    // Guardar información del slot
    selectedSlot = {
        id: card.dataset.slotId,
        vetId: card.dataset.vetId,
        vetName: card.dataset.vetName,
        startTime: card.dataset.start,
        endTime: card.dataset.end
    };
    
    // Mostrar formulario de cita
    showAppointmentForm();
}

function showAppointmentForm() {
    const formSection = document.getElementById('appointment-form-section');
    formSection.classList.remove('d-none');
    
    // Llenar campos
    document.getElementById('form-date').value = formatDate(selectedDate);
    document.getElementById('form-time').value = `${formatTime(selectedSlot.startTime)} - ${formatTime(selectedSlot.endTime)}`;
    document.getElementById('form-vet').value = selectedSlot.vetName;
    
    // Scroll al formulario
    formSection.scrollIntoView({ behavior: 'smooth' });
}

async function loadUserPets() {
    try {
        const response = await authenticatedFetch('/api/pets/');
        
        if (response.ok) {
            const data = await response.json();
            const pets = data.results || data;
            
            const petSelect = document.getElementById('form-pet');
            petSelect.innerHTML = '';  // Limpiar el select sin opción por defecto
            
            pets.forEach(pet => {
                const option = document.createElement('option');
                option.value = pet.id;
                option.textContent = `${pet.name} (${pet.species})`;
                petSelect.appendChild(option);
            });
            
            if (pets.length === 0) {
                showAlert('calendar-alert', 
                    'No tienes mascotas registradas. Por favor, registra una mascota antes de agendar una cita.', 
                    'warning');
            }
        }
    } catch (error) {
        console.error('Error loading pets:', error);
    }
}

async function submitAppointment() {
    const petId = document.getElementById('form-pet').value;
    const reason = document.getElementById('form-reason').value;
    const notes = document.getElementById('form-notes').value;
    
    if (!petId) {
        showAlert('calendar-alert', 'Por favor, seleccione una mascota', 'warning');
        return;
    }
    
    if (!reason) {
        showAlert('calendar-alert', 'Por favor, ingrese el motivo de la consulta', 'warning');
        return;
    }
    
    const userData = getUserData();
    
    // HU006: Si estamos reprogramando
    if (rescheduleAppointmentId) {
        await rescheduleAppointment(rescheduleAppointmentId);
        return;
    }
    
    // HU002: Crear nueva cita
    const appointmentData = {
        pet: parseInt(petId),
        client: userData.id,
        veterinarian: parseInt(selectedSlot.vetId),
        time_slot: parseInt(selectedSlot.id),
        appointment_date: selectedDate,
        appointment_time: selectedSlot.startTime,
        reason: reason,
        notes: notes
    };
    
    try {
        const response = await authenticatedFetch('/api/appointments/', {
            method: 'POST',
            body: JSON.stringify(appointmentData)
        });
        
        if (response.ok) {
            showAlert('calendar-alert', 'Cita agendada exitosamente', 'success');
            
            // Resetear formulario
            document.getElementById('appointment-form').reset();
            document.getElementById('appointment-form-section').classList.add('d-none');
            
            // Recargar calendario
            await loadCalendarData();
            
            // Scroll arriba
            window.scrollTo({ top: 0, behavior: 'smooth' });
            
            setTimeout(() => {
                window.location.href = '/dashboard/';
            }, 2000);
        } else {
            const errorData = await response.json();
            let errorMessage = 'Error al agendar la cita';
            
            if (errorData.time_slot) {
                errorMessage = errorData.time_slot[0];
            } else if (errorData.pet) {
                errorMessage = errorData.pet[0];
            }
            
            showAlert('calendar-alert', errorMessage, 'danger');
        }
    } catch (error) {
        console.error('Error creating appointment:', error);
        showAlert('calendar-alert', 'Error al agendar la cita', 'danger');
    }
}

// HU006: Reprogramar cita
async function rescheduleAppointment(appointmentId) {
    const reason = document.getElementById('form-notes').value || 'Reprogramación solicitada por el cliente';
    
    const rescheduleData = {
        new_date: selectedDate,
        new_time: selectedSlot.startTime,
        new_veterinarian: parseInt(selectedSlot.vetId),
        new_time_slot: parseInt(selectedSlot.id),
        reason: reason
    };
    
    try {
        const response = await authenticatedFetch(`/api/appointments/${appointmentId}/reschedule/`, {
            method: 'POST',
            body: JSON.stringify(rescheduleData)
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // Mensaje principal con información del cliente y mascota
            let rescheduleMessage = data.message || 'Cita reprogramada exitosamente';
            if (data.client && data.pet) {
                rescheduleMessage = `Cita reprogramada para ${data.pet.name} (Cliente: ${data.client.name})`;
            }
            showAlert('calendar-alert', rescheduleMessage, 'success');
            
            // Resetear formulario y ocultar sección
            document.getElementById('appointment-form').reset();
            document.getElementById('appointment-form-section').classList.add('d-none');
            
            // Mostrar información detallada de la reprogramación
            if (data.old_data && data.pet) {
                setTimeout(() => {
                    showAlert('calendar-alert', 
                        `📅 ${data.pet.name}: Cambio de ${data.old_data.date} ${data.old_data.time} (Dr. ${data.old_data.veterinarian}) → ${selectedDate} ${formatTime(selectedSlot.startTime)}`, 
                        'info');
                }, 1500);
            }
            
            // Cerrar modal automáticamente y redirigir
            setTimeout(() => {
                window.location.href = '/dashboard/';
            }, 3000);
        } else {
            const errorData = await response.json();
            let errorMsg = 'Error al reprogramar la cita';
            if (errorData.error) {
                errorMsg = errorData.error;
            } else if (errorData.detail) {
                errorMsg = errorData.detail;
            } else if (typeof errorData === 'object' && Object.keys(errorData).length > 0) {
                // Mostrar el primer error encontrado
                const firstError = Object.values(errorData)[0];
                errorMsg = Array.isArray(firstError) ? firstError[0] : firstError;
            }
            showAlert('calendar-alert', errorMsg, 'danger');
        }
    } catch (error) {
        console.error('Error rescheduling appointment:', error);
        showAlert('calendar-alert', 'Error al reprogramar la cita', 'danger');
    }
}

