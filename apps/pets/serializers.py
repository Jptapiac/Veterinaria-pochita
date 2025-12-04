from rest_framework import serializers
from .models import Pet, MedicalRecord, PreRegisteredPet
from apps.users.serializers import UserSerializer


class PetSerializer(serializers.ModelSerializer):
    """Serializer para el modelo Pet"""
    owner_name = serializers.CharField(source='owner.get_full_name', read_only=True)
    age = serializers.IntegerField(read_only=True)
    
    class Meta:
        model = Pet
        fields = (
            'id', 'name', 'species', 'breed', 'gender', 'birth_date',
            'color', 'weight', 'owner', 'owner_name', 'microchip',
            'photo', 'notes', 'is_active', 'age', 'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'created_at', 'updated_at')


class PetCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear mascotas"""
    
    class Meta:
        model = Pet
        fields = (
            'name', 'species', 'breed', 'gender', 'birth_date',
            'color', 'weight', 'owner', 'microchip', 'photo', 'notes'
        )
    
    def validate_birth_date(self, value):
        """Validar que la fecha de nacimiento no sea futura"""
        if value:
            from datetime import date
            today = date.today()
            
            if value > today:
                raise serializers.ValidationError(
                    "La fecha de nacimiento no puede ser futura. Por favor, ingresa una fecha válida."
                )
        
        return value
    
    def validate(self, attrs):
        # Validar que el dueño sea un cliente
        owner = attrs.get('owner')
        if owner and owner.role != 'CLIENTE':
            raise serializers.ValidationError({
                "owner": "El dueño debe ser un usuario con rol de CLIENTE."
            })
        return attrs


class MedicalRecordSerializer(serializers.ModelSerializer):
    """Serializer para el modelo MedicalRecord"""
    pet_name = serializers.CharField(source='pet.name', read_only=True)
    veterinarian_name = serializers.CharField(source='veterinarian.get_full_name', read_only=True)
    
    class Meta:
        model = MedicalRecord
        fields = (
            'id', 'pet', 'pet_name', 'veterinarian', 'veterinarian_name',
            'visit_date', 'reason', 'diagnosis', 'treatment', 'prescription',
            'weight_at_visit', 'temperature', 'notes', 'next_visit',
            'created_at', 'updated_at'
        )
        read_only_fields = ('id', 'visit_date', 'created_at', 'updated_at')


class MedicalRecordCreateSerializer(serializers.ModelSerializer):
    """Serializer para crear fichas médicas"""
    
    class Meta:
        model = MedicalRecord
        fields = (
            'pet', 'veterinarian', 'reason', 'diagnosis', 'treatment',
            'prescription', 'weight_at_visit', 'temperature', 'notes', 'next_visit'
        )
    
    def validate(self, attrs):
        # Validar que el veterinario sea realmente un veterinario
        veterinarian = attrs.get('veterinarian')
        if veterinarian and veterinarian.role != 'VETERINARIO':
            raise serializers.ValidationError({
                "veterinarian": "El veterinario debe ser un usuario con rol de VETERINARIO."
            })
        return attrs


class PreRegisteredPetSerializer(serializers.ModelSerializer):
    """Serializer para mascotas pre-registradas"""
    
    class Meta:
        model = PreRegisteredPet
        fields = (
            'id', 'name', 'species', 'breed', 'gender', 'birth_date',
            'color', 'weight', 'owner_email', 'owner_name', 'owner_phone',
            'is_claimed', 'notes', 'created_at'
        )
        read_only_fields = ('id', 'is_claimed', 'claimed_by', 'created_at')
    
    def validate_owner_email(self, value):
        """Validar que el email no esté ya registrado como usuario"""
        from django.contrib.auth import get_user_model
        User = get_user_model()
        
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(
                "Este email ya está registrado. Por favor, inicia sesión."
            )
        
        return value
    
    def validate_birth_date(self, value):
        """Validar que la fecha de nacimiento no sea futura"""
        if value:
            from datetime import date
            today = date.today()
            
            if value > today:
                raise serializers.ValidationError(
                    "La fecha de nacimiento no puede ser futura. Por favor, ingresa una fecha válida."
                )
        
        return value

