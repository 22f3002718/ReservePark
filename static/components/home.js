export default {
  template: `
    <div class="d-flex justify-content-center align-items-center vh-100" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%);">
      <div class="bg-light rounded shadow-lg p-5 text-center" style="min-width: 65%; max-width: 800px;">
        <h1 class="fw-bold mb-3" style="color: #3B82F6;">Welcome to ReservePark</h1>
        <p class="lead mb-4 text-muted">Your Smart Vehicle Parking Management Solution</p>
        <p class="mb-4">Find, reserve, and manage parking spots with ease. Track your parking history and costs seamlessly.</p>
        <router-link to="/login" class="btn btn-primary btn-lg px-5 shadow" style="background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%); border: none;">Get Started</router-link>
      </div>
    </div>
  `
}
