export default {
  template: `
    <div class="container py-4">
      <h2 class="fw-bold mb-4">My Parking Summary</h2>
      <div v-if="summary" class="row">
        <div class="col-md-4 mb-3">
          <div class="card text-center">
            <div class="card-body">
              <h3 class="text-primary">₹{{ summary.total_spent }}</h3>
              <p class="text-muted">Total Spent</p>
            </div>
          </div>
        </div>
        <div class="col-md-4 mb-3">
          <div class="card text-center">
            <div class="card-body">
              <h3 class="text-success">{{ summary.total_reservations }}</h3>
              <p class="text-muted">Total Reservations</p>
            </div>
          </div>
        </div>
        <div class="col-md-4 mb-3">
          <div class="card text-center">
            <div class="card-body">
              <h5 class="text-info">{{ summary.most_used_lot }}</h5>
              <p class="text-muted">Most Used Lot</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Pie Chart -->
      <div class="row mt-5">
        <div class="col-md-6 mx-auto">
          <div class="card shadow-sm">
            <div class="card-header bg-primary text-white">
              <h5 class="mb-0">Parking Lot Usage Distribution</h5>
            </div>
            <div class="card-body">
              <canvas id="lotUsageChart" style="max-height: 400px;"></canvas>
            </div>
          </div>
        </div>
      </div>

      <!-- Reservations Table -->
      <div class="row mt-5">
        <div class="col-12">
          <div class="card shadow-sm">
            <div class="card-header bg-primary text-white">
              <h5 class="mb-0">Reservation History</h5>
            </div>
            <div class="card-body">
              <div class="table-responsive">
                <table class="table table-striped table-hover">
                  <thead>
                    <tr>
                      <th>Parking Lot</th>
                      <th>Spot Number</th>
                      <th>Parking Time</th>
                      <th>Leaving Time</th>
                      <th>Cost</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="res in summary.summary" :key="res.reservation_id">
                      <td>{{ res.parking_lot }}</td>
                      <td>{{ res.spot_number }}</td>
                      <td>{{ formatDateTime(res.parking_time) }}</td>
                      <td>{{ res.leaving_time ? formatDateTime(res.leaving_time) : 'N/A' }}</td>
                      <td>₹{{ res.cost }}</td>
                      <td>
                        <span :class="getStatusBadge(res.status)">
                          {{ res.status }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  data() {
    return {
      summary: null,
      chart: null
    };
  },
  mounted() {
    this.loadSummary();
  },
  methods: {
    loadSummary() {
      fetch('/api/user/parking_summary', {
        headers: {
          'authentication-token': localStorage.getItem('auth_token')
        }
      })
      .then(res => res.json())
      .then(data => {
        this.summary = data;
        this.$nextTick(() => {
          this.createChart();
        });
      });
    },

    createChart() {
      if (!this.summary || !this.summary.summary) return;

      // Calculate lot usage from reservations
      const lotUsage = {};
      this.summary.summary.forEach(res => {
        if (res.parking_lot !== 'N/A') {
          lotUsage[res.parking_lot] = (lotUsage[res.parking_lot] || 0) + 1;
        }
      });

      const labels = Object.keys(lotUsage);
      const data = Object.values(lotUsage);

      const ctx = document.getElementById('lotUsageChart');
      if (ctx) {
        if (this.chart) {
          this.chart.destroy();
        }

        this.chart = new Chart(ctx, {
          type: 'pie',
          data: {
            labels: labels.length > 0 ? labels : ['No Data'],
            datasets: [
              {
                data: data.length > 0 ? data : [1],
                backgroundColor: [
                  '#3B82F6',
                  '#10B981',
                  '#F59E0B',
                  '#EF4444',
                  '#8B5CF6',
                  '#EC4899',
                  '#14B8A6',
                  '#F97316'
                ],
                borderColor: '#fff',
                borderWidth: 2
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  padding: 15,
                  font: {
                    size: 13
                  }
                }
              },
              tooltip: {
                callbacks: {
                  label: function(context) {
                    const total = context.dataset.data.reduce((a, b) => a + b, 0);
                    const percentage = ((context.parsed / total) * 100).toFixed(1);
                    return `${context.label}: ${context.parsed} (${percentage}%)`;
                  }
                }
              }
            }
          }
        });
      }
    },

    formatDateTime(dateString) {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      return date.toLocaleString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    },

    getStatusBadge(status) {
      const statusMap = {
        'completed': 'badge bg-success',
        'ongoing': 'badge bg-warning',
        'cancelled': 'badge bg-danger',
        'pending': 'badge bg-info'
      };
      return statusMap[status] || 'badge bg-secondary';
    }
  }
};
