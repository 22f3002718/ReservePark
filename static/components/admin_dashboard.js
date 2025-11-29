export default {
  template: `
    <div class="container-fluid py-4" style="background-color: #f8f9fa; min-height: 100vh;">
      <div class="container">
        <!-- Header -->
        <div class="d-flex justify-content-between align-items-center mb-4">
          <h2 class="fw-bold">
            Admin Dashboard - Parking Lots
          </h2>
          <button class="btn btn-primary" @click="showCreateModal" data-testid="create-parking-lot-btn">
            Add Parking Lot
          </button>
        </div>

        <!-- Parking Lots List -->
        <div class="row" data-testid="parking-lots-list">
          <div v-if="parkingLots.length === 0" class="col-12">
            <div class="alert alert-info">
              No parking lots found. Create your first parking lot to get started!
            </div>
          </div>

          <div v-for="lot in parkingLots" :key="lot.id" class="col-md-6 col-lg-4 mb-4">
            <div class="card h-100 shadow-sm border-0" :data-testid="'parking-lot-card-' + lot.id">
              <div class="card-header text-white" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);">
                <h5 class="mb-0 fw-bold">{{ lot.prime_location_name }}</h5>
              </div>
              <div class="card-body">
                <p class="mb-2">
                  <strong>Address:</strong> {{ lot.address }}
                </p>
                <p class="mb-2">
                  <strong>PIN:</strong> {{ lot.pin_code }}
                </p>
                <p class="mb-2">
                  <strong>Price:</strong> ₹{{ lot.price_per_hour }}/hour
                </p>
                <hr>
                <div class="row text-center">
                  <div class="col-6">
                    <h4 class="text-primary">{{ lot.number_of_spots }}</h4>
                    <small class="text-muted">Total Spots</small>
                  </div>
                  <div class="col-6">
                    <h4 class="text-success">{{ lot.available_spots }}</h4>
                    <small class="text-muted">Available</small>
                  </div>
                </div>
              </div>
              <div class="card-footer bg-transparent">
                <button class="btn btn-sm btn-outline-primary me-2" @click="editLot(lot)" data-testid="edit-lot-btn">
                  Edit
                </button>
                <button class="btn btn-sm btn-outline-danger" @click="deleteLot(lot.id)" data-testid="delete-lot-btn">
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Create/Edit Modal -->
        <div class="modal fade" id="lotModal" tabindex="-1">
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);">
                <h5 class="modal-title text-white">{{ isEditMode ? 'Edit Parking Lot' : 'Create Parking Lot' }}</h5>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body">
                <div class="mb-3">
                  <label class="form-label fw-bold">Location Name *</label>
                  <input type="text" class="form-control" v-model="formData.prime_location_name" required>
                </div>
                <div class="mb-3">
                  <label class="form-label fw-bold">Address *</label>
                  <textarea class="form-control" v-model="formData.address" rows="2" required></textarea>
                </div>
                <div class="mb-3">
                  <label class="form-label fw-bold">PIN Code *</label>
                  <input type="text" class="form-control" v-model="formData.pin_code" required>
                </div>
                <div class="mb-3">
                  <label class="form-label fw-bold">Price per Hour (₹) *</label>
                  <input type="number" class="form-control" v-model="formData.price_per_hour" min="0" step="0.01" required>
                </div>
                <div class="mb-3">
                  <label class="form-label fw-bold">Number of Spots *</label>
                  <input type="number" class="form-control" v-model="formData.number_of_spots" min="1" required>
                </div>
                <div v-if="errorMessage" class="alert alert-danger">{{ errorMessage }}</div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="button" class="btn btn-primary" @click="saveLot" data-testid="save-lot-btn">
                  {{ isEditMode ? 'Update' : 'Create' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,

  data() {
    return {
      parkingLots: [],
      isEditMode: false,
      formData: {
        prime_location_name: '',
        address: '',
        pin_code: '',
        price_per_hour: 0,
        number_of_spots: 0
      },
      currentLotId: null,
      errorMessage: ''
    };
  },

  mounted() {
    this.loadParkingLots();
  },

  methods: {
    loadParkingLots() {
      fetch('/api/parking_lots', {
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          this.parkingLots = data;
        }
      })
      .catch(err => console.error('Error loading parking lots:', err));
    },

    showCreateModal() {
      this.isEditMode = false;
      this.formData = {
        prime_location_name: '',
        address: '',
        pin_code: '',
        price_per_hour: 0,
        number_of_spots: 0
      };
      this.errorMessage = '';
      new bootstrap.Modal(document.getElementById('lotModal')).show();
    },

    editLot(lot) {
      this.isEditMode = true;
      this.currentLotId = lot.id;
      this.formData = {
        prime_location_name: lot.prime_location_name,
        address: lot.address,
        pin_code: lot.pin_code,
        price_per_hour: lot.price_per_hour,
        number_of_spots: lot.number_of_spots
      };
      this.errorMessage = '';
      new bootstrap.Modal(document.getElementById('lotModal')).show();
    },

    saveLot() {
      const url = this.isEditMode 
        ? `/api/parking_lots/${this.currentLotId}` 
        : '/api/parking_lots';
      
      const method = this.isEditMode ? 'PUT' : 'POST';
      
      // Convert string numbers to actual numbers
      const payload = {
        prime_location_name: this.formData.prime_location_name,
        address: this.formData.address,
        pin_code: this.formData.pin_code,
        price_per_hour: parseFloat(this.formData.price_per_hour),
        number_of_spots: parseInt(this.formData.number_of_spots)
      };

      console.log('Sending payload:', payload);

      fetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json',
          'authentication-token': localStorage.getItem('auth_token')
        },
        body: JSON.stringify(payload)
      })
      .then(res => res.json())
      .then(data => {
        console.log('Response:', data);
        if (data.message) {
          if (data.message.includes('successfully')) {
            bootstrap.Modal.getInstance(document.getElementById('lotModal')).hide();
            this.loadParkingLots();
          } else {
            this.errorMessage = data.message;
          }
        }
      })
      .catch(err => {
        console.error('Error saving parking lot:', err);
        this.errorMessage = 'Failed to save parking lot. Please try again.';
      });
    },

    deleteLot(lotId) {
      if (!confirm('Are you sure you want to delete this parking lot? This action cannot be undone.')) {
        return;
      }

      fetch(`/api/parking_lots/${lotId}`, {
        method: 'DELETE',
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        if (data.message) {
          alert(data.message);
          if (data.message.includes('successfully')) {
            this.loadParkingLots();
          }
        }
      })
      .catch(err => console.error('Error deleting parking lot:', err));
    }
  }
};
