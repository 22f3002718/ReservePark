export default {
  template: `
      <div>
        <!-- Top Navbar -->
        <nav class="navbar navbar-light bg-white px-4 fixed-top shadow-sm">
          <span class="navbar-brand fw-bold" style="color: #3B82F6;">
            ReservePark
          </span>
          <router-link to="/login" class="btn btn-link">Login</router-link>
        </nav>
  
        <!-- Carousel -->
        <div id="carouselExampleCaptions" class="carousel slide" data-bs-ride="carousel" style="height: 100vh; margin-top: 56px;">
          <div class="carousel-inner h-100">
            <div class="carousel-item active h-100">
              <div class="d-block w-100 h-100" style="background: url('/static/assets/login_1.png') no-repeat center center; background-size: cover;"></div>
              <div class="carousel-caption d-none d-md-block bg-dark bg-opacity-75 p-4 rounded">
                <h5 class="fw-bold">Smart Parking Solutions</h5>
                <p>Reserve your parking spot in advance and save time</p>
              </div>
            </div>
            <div class="carousel-item h-100">
              <div class="d-block w-100 h-100" style="background: url('/static/assets/login_2.png') no-repeat center center; background-size: cover;"></div>
              <div class="carousel-caption d-none d-md-block bg-dark bg-opacity-75 p-4 rounded">
                <h5 class="fw-bold">Track Your Parking</h5>
                <p>Monitor your parking history and expenses easily</p>
              </div>
            </div>
            <div class="carousel-item h-100">
              <div class="d-block w-100 h-100" style="background: url('/static/assets/login_3.png') no-repeat center center; background-size: cover;"></div>
              <div class="carousel-caption d-none d-md-block bg-dark bg-opacity-75 p-4 rounded">
                <h5 class="fw-bold">Hassle-Free Management</h5>
                <p>Manage multiple parking lots effortlessly</p>
              </div>
            </div>
          </div>
          <button class="carousel-control-prev" type="button" data-bs-target="#carouselExampleCaptions" data-bs-slide="prev">
            <span class="carousel-control-prev-icon" aria-hidden="true"></span>
          </button>
          <button class="carousel-control-next" type="button" data-bs-target="#carouselExampleCaptions" data-bs-slide="next">
            <span class="carousel-control-next-icon" aria-hidden="true"></span>
          </button>
        </div>
  
        <!-- Login Card Overlay -->
        <div class="position-absolute top-50 start-50 translate-middle" style="width: 420px; z-index: 10;">
          <div class="card shadow-lg border-0">
            <div class="card-body p-4">
              <div class="text-center mb-4">
                <h3 class="mt-3 mb-1 fw-bold">Welcome Back</h3>
                <p class="text-muted small">Login to ReservePark</p>
              </div>
  
              <!-- Email field -->
              <div class="mb-3">
                <label for="email" class="form-label fw-semibold">Email Address</label>
                <input 
                  type="email" 
                  id="email" 
                  v-model="formData.email" 
                  class="form-control"
                  placeholder="Enter your email"
                  required
                >
              </div>
  
              <!-- Password field -->
              <div class="mb-3">
                <label for="pass" class="form-label fw-semibold">Password</label>
                <input 
                  type="password" 
                  id="pass" 
                  v-model="formData.password" 
                  class="form-control"
                  placeholder="Enter your password"
                  required
                >
              </div>
  
              <div class="d-grid mb-3">
                <button class="btn btn-primary py-2" @click="loginUser" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%); border: none;">
                  <strong>Login</strong>
                </button> 
              </div>
  
              <!-- Error message -->
              <div v-if="message" class="alert alert-danger py-2 text-center" role="alert">
                <small>{{ message }}</small>
              </div>
  
              <!-- Register link -->
              <div class="text-center mt-3">
                <p class="mb-2 text-muted small">Don't have an account?</p>
                <router-link to="/register" class="btn btn-outline-secondary btn-sm w-100">Create New Account</router-link>
              </div>
            </div>
          </div>
        </div>
      </div>
    `,

  data: function () {
    return {
      formData: {
        email: "",
        password: ""
      },
      message: ""
    };
  },

  methods: {
    loginUser: function () {
      fetch('/api/login', {
        method: 'POST',
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(this.formData)
      })
        .then(response => response.json().then(data => {
          if (response.ok) {
            localStorage.setItem("auth_token", data["auth-token"]);
            localStorage.setItem("id", data.id);
            localStorage.setItem("username", data.username);
            if (data.roles.includes('admin')) {
              this.$router.push('/admindashboard')
            }
            else {
              this.$router.push('/dashboard');
            }
          }
          else {
            this.message = data.message;
          }
        }))
        .catch(error => {
          console.error("Error logging in:", error);
          this.message = "Server error. Please try again later.";
        });
    }
  }
};
