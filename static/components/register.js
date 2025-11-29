export default {
  template: `
    <div class="min-vh-100 d-flex align-items-center justify-content-center" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);">
      <div class="container">
        <div class="row justify-content-center">
          <div class="col-md-6 col-lg-5">
            <div class="card shadow-lg border-0">
              <div class="card-body p-5">
                <div class="text-center mb-4">
                  <h2 class="fw-bold mt-3">Create Account</h2>
                  <p class="text-muted">Join ReservePark today</p>
                </div>

                <div class="mb-3">
                  <label for="email" class="form-label fw-semibold">Email Address</label>
                  <input type="email" id="email" v-model="formData.email" class="form-control" placeholder="your.email@example.com" required>
                </div>

                <div class="mb-3">
                  <label for="username" class="form-label fw-semibold">Username</label>
                  <input type="text" id="username" v-model="formData.username" class="form-control" placeholder="Choose a username" required>
                </div>

                <div class="mb-3">
                  <label for="password" class="form-label fw-semibold">Password</label>
                  <input type="password" id="password" v-model="formData.password" class="form-control" placeholder="Create a password" required>
                </div>

                <div class="mb-3">
                  <label for="dob" class="form-label fw-semibold">Date of Birth</label>
                  <input type="date" id="dob" v-model="formData.dob" class="form-control" required>
                </div>

                <div class="d-grid mb-3">
                  <button class="btn btn-primary py-2" @click="registerUser" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%); border: none;">
                    <strong>Create Account</strong>
                  </button> 
                </div>

                <div v-if="message" class="alert alert-danger py-2 text-center" role="alert">
                  <small>{{ message }}</small>
                </div>

                <div class="text-center mt-3">
                  <p class="mb-2 text-muted small">Already have an account?</p>
                  <router-link to="/login" class="btn btn-outline-secondary btn-sm w-100">Login Here</router-link>
                </div>
              </div>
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
        username: "",
        password: "",
        dob: ""
      },
      message: ""
    };
  },
  methods: {
    registerUser: function () {
      fetch('/api/register', {
        method: 'POST',
        headers: {
          "Content-Type": 'application/json'
        },
        body: JSON.stringify(this.formData)
      })
        .then(response => {
          return response.json().then(data => {
            if (response.ok) {
              this.$router.push('/login');
            } else {
              this.message = data.message;
            }
          });
        })
        .catch(error => {
          console.error("Error during registration:", error);
          this.message = "Something went wrong. Please try again.";
        });
    }
  }
};
