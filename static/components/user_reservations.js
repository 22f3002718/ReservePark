export default {
  template: `
    <div class="container py-4">
      <h2 class="fw-bold mb-4">
        My Reservations
      </h2>

      <div v-if="reservations.length === 0" class="alert alert-info">
        No reservations found. Reserve a parking spot from the dashboard.
      </div>

      <div class="table-responsive" v-else>
        <table class="table table-hover">
          <thead class="table-dark">
            <tr>
              <th>Parking Lot</th>
              <th>Spot #</th>
              <th>Parking Time</th>
              <th>Leaving Time</th>
              <th>Cost</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="res in reservations" :key="res.id">
              <td>{{ res.parking_lot_name }}</td>
              <td><span class="badge bg-primary">{{ res.spot_number }}</span></td>
              <td>{{ formatDate(res.parking_timestamp) }}</td>
              <td>{{ res.leaving_timestamp ? formatDate(res.leaving_timestamp) : 'N/A' }}</td>
              <td><strong class="text-success">₹{{ res.parking_cost }}</strong></td>
              <td>
                <span :class="getStatusClass(res.status)">
                  {{ res.status.toUpperCase() }}
                </span>
              </td>
              <td>
                <button v-if="res.status === 'reserved'" class="btn btn-sm btn-success me-1" @click="markOccupied(res.id)">
                  Mark Occupied
                </button>
                <button v-if="res.status === 'occupied'" class="btn btn-sm btn-danger" @click="releaseSpot(res.id)">
                  Release Spot
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="mt-4">
        <button class="btn btn-outline-primary" @click="exportCSV">
          Export as CSV
        </button>
      </div>
    </div>
  `,

  data() {
    return {
      reservations: []
    };
  },

  mounted() {
    this.loadReservations();
  },

  methods: {
    loadReservations() {
      fetch('/api/reservations', {
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          this.reservations = data;
        }
      })
      .catch(err => console.error('Error:', err));
    },

    formatDate(dateStr) {
      const date = new Date(dateStr);
      return date.toLocaleString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    },

    getStatusClass(status) {
      const classes = {
        'reserved': 'badge bg-warning',
        'occupied': 'badge bg-info',
        'completed': 'badge bg-success'
      };
      return classes[status] || 'badge bg-secondary';
    },

    markOccupied(reservationId) {
      fetch(`/api/reservations/${reservationId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'authentication-token': localStorage.getItem('auth_token')
        },
        body: JSON.stringify({ status: 'occupied' })
      })
      .then(res => res.json())
      .then(data => {
        alert(data.message);
        this.loadReservations();
      });
    },

    releaseSpot(reservationId) {
      if (!confirm('Are you sure you want to release this spot? Your parking cost will be calculated.')) {
        return;
      }

      fetch(`/api/reservations/${reservationId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'authentication-token': localStorage.getItem('auth_token')
        },
        body: JSON.stringify({ status: 'completed' })
      })
      .then(res => res.json())
      .then(data => {
        alert(data.message + ` Total Cost: ₹${data.parking_cost}`);
        this.loadReservations();
      });
    },

    exportCSV() {
      const userId = localStorage.getItem('id');
      fetch(`/api/export?user_id=${userId}`, {
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        alert('CSV export started. Download will begin shortly.');
        setTimeout(() => {
          window.location.href = `/api/csv_result/${data.id}`;
        }, 3000);
      });
    }
  }
};
