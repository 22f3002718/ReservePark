export default {
    template: `
    <div class="container-fluid py-4" style="background-color: #f8f9fa; min-height: 100vh;">
      <div class="container">
        <h2 class="fw-bold mb-4">Live Parking Status</h2>

        <!-- Parking Lot Selector -->
        <div class="card shadow-sm border-0 mb-4">
          <div class="card-body">
            <div class="row align-items-center">
              <div class="col-md-4">
                <label class="form-label fw-bold">Select Parking Lot:</label>
                <select class="form-select" v-model="selectedLotId" @change="loadSpots">
                  <option value="" disabled>Choose a location...</option>
                  <option v-for="lot in parkingLots" :key="lot.id" :value="lot.id">
                    {{ lot.prime_location_name }}
                  </option>
                </select>
              </div>
              <div class="col-md-8 text-end" v-if="selectedLotId">
                <span class="badge bg-success me-2">Available</span>
                <span class="badge bg-warning text-dark me-2">Reserved</span>
                <span class="badge bg-danger">Occupied</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Spots Grid -->
        <div v-if="selectedLotId" class="row g-3">
          <div v-if="loading" class="col-12 text-center py-5">
            <div class="spinner-border text-primary" role="status">
              <span class="visually-hidden">Loading...</span>
            </div>
          </div>

          <div v-else-if="spots.length === 0" class="col-12">
            <div class="alert alert-info">No spots found in this parking lot.</div>
          </div>

          <div v-else v-for="spot in spots" :key="spot.id" class="col-6 col-md-4 col-lg-3 col-xl-2">
            <div class="card h-100 text-center border-0 shadow-sm spot-card" 
                 :class="getSpotClass(spot.status)"
                 style="cursor: pointer; transition: transform 0.2s;"
                 @click="showSpotDetails(spot)">
              <div class="card-body d-flex flex-column justify-content-center align-items-center py-4">
                <h3 class="fw-bold mb-0">{{ spot.spot_number }}</h3>
                <small class="text-uppercase fw-bold mt-2" style="font-size: 0.7rem;">{{ spot.status }}</small>
              </div>
            </div>
          </div>
        </div>

        <!-- Details Modal -->
        <div class="modal fade" id="spotDetailsModal" tabindex="-1">
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header" :class="modalHeaderClass">
                <h5 class="modal-title text-white">Spot #{{ selectedSpot?.spot_number }} Details</h5>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body">
                <div v-if="selectedSpot?.active_reservation">
                  <div class="mb-3">
                    <label class="fw-bold text-muted">Occupied By</label>
                    <p class="fs-5">{{ selectedSpot.active_reservation.username }}</p>
                  </div>
                  <div class="mb-3">
                    <label class="fw-bold text-muted">Parked Since</label>
                    <p class="fs-5">{{ formatDate(selectedSpot.active_reservation.parking_timestamp) }}</p>
                  </div>
                  <div class="alert" :class="selectedSpot.status === 'occupied' ? 'alert-danger' : 'alert-warning'">
                    This spot is currently <strong>{{ selectedSpot.status }}</strong>.
                  </div>
                </div>
                <div v-else>
                  <p class="text-center text-muted my-3">
                    This spot is currently <strong>{{ selectedSpot?.status }}</strong> and has no active vehicle details.
                  </p>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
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
            selectedLotId: "",
            spots: [],
            loading: false,
            selectedSpot: null
        };
    },

    computed: {
        modalHeaderClass() {
            if (!this.selectedSpot) return 'bg-secondary';
            switch (this.selectedSpot.status) {
                case 'available': return 'bg-success';
                case 'reserved': return 'bg-warning';
                case 'occupied': return 'bg-danger';
                default: return 'bg-secondary';
            }
        }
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

        loadSpots() {
            if (!this.selectedLotId) return;

            this.loading = true;
            this.spots = [];

            fetch(`/api/parking_spots?lot_id=${this.selectedLotId}`, {
                headers: {
                    'authentication-token': localStorage.getItem('auth_token')
                }
            })
                .then(res => res.json())
                .then(data => {
                    this.spots = data;
                    this.loading = false;
                })
                .catch(err => {
                    console.error('Error loading spots:', err);
                    this.loading = false;
                });
        },

        getSpotClass(status) {
            switch (status) {
                case 'available': return 'bg-success text-white';
                case 'reserved': return 'bg-warning text-dark';
                case 'occupied': return 'bg-danger text-white';
                default: return 'bg-secondary text-white';
            }
        },

        showSpotDetails(spot) {
            this.selectedSpot = spot;
            new bootstrap.Modal(document.getElementById('spotDetailsModal')).show();
        },

        formatDate(dateString) {
            if (!dateString) return 'N/A';
            return new Date(dateString).toLocaleString();
        }
    }
};
