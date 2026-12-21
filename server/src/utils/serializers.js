// The only place that decides which fields leave the API.

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

module.exports = { serializeUser };
