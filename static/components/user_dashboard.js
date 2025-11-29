export default {
  template: `
    <div class="container-fluid py-4" style="background-color: #f8f9fa; min-height: 100vh;">
      <div class="container">
        <!-- Header -->
        <div class="mb-4">
          <h2 class="fw-bold">
            Available Parking Lots
          </h2>
          <p class="text-muted">Reserve your parking spot now</p>
        </div>

        <!-- Parking Lots List -->
        <div class="row" data-testid="parking-lots-list">
          <div v-if="parkingLots.length === 0" class="col-12">
            <div class="alert alert-info">
              No parking lots available at the moment. Please check back later.
            </div>
          </div>

          <div v-for="lot in parkingLots" :key="lot.id" class="col-md-6 col-lg-4 mb-4">
            <div class="card h-100 shadow-sm border-0 hover-card" :data-testid="'parking-lot-card-' + lot.id">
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
                <div class="row text-center mb-3">
                  <div class="col-6">
                    <h4 class="text-primary mb-0">{{ lot.number_of_spots }}</h4>
                    <small class="text-muted">Total Spots</small>
                  </div>
                  <div class="col-6">
                    <h4 :class="lot.available_spots > 0 ? 'text-success' : 'text-danger'" class="mb-0">
                      {{ lot.available_spots }}
                    </h4>
                    <small class="text-muted">Available</small>
                  </div>
                </div>
                <button 
                  v-if="lot.available_spots > 0" 
                  class="btn btn-primary w-100"
                  @click="reserveSpot(lot.id)"
                  data-testid="reserve-spot-btn"
                >
                  Reserve Spot
                </button>
                <button v-else class="btn btn-secondary w-100" disabled>
                  Full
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
      parkingLots: []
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

    reserveSpot(lotId) {
      if (!confirm('Are you sure you want to reserve a parking spot at this location?')) {
        return;
      }

      fetch('/api/reservations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'authentication-token': localStorage.getItem('auth_token')
        },
        body: JSON.stringify({
          parking_lot_id: lotId
        })
      })
      .then(res => res.json())
      .then(data => {
        if (data.message) {
          alert(data.message + (data.spot_number ? ` - Spot #${data.spot_number}` : ''));
          if (data.message.includes('successfully')) {
            this.loadParkingLots();
            // Redirect to reservations page
            this.$router.push('/user/reservations');
          }
        }
      })
      .catch(err => {
        console.error('Error reserving spot:', err);
        alert('Failed to reserve spot. Please try again.');
      });
    }
  }
};
