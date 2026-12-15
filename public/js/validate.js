const username = document.getElementById('username');
const password = document.getElementById('password');
const confirmation = document.getElementById('confirm_password');

if (username) {
  function validateAccount() {
    // Match the database's character limit even for non-BMP characters.
    const length = Array.from(username.value.trim()).length;
    username.setCustomValidity(length < 1 || length > 50 ? 'Въведете име от 1 до 50 знака.' : '');

    if (confirmation) {
      const characters = Array.from(password.value).length;
      const bytes = new TextEncoder().encode(password.value).length;
      password.setCustomValidity(
        characters < 6 || bytes > 72 ? 'Паролата трябва да съдържа поне 6 знака и до 72 байта.' : '',
      );
      confirmation.setCustomValidity(
        password.value !== confirmation.value ? 'Паролите не съвпадат.' : '',
      );
    }
  }

  username.form.addEventListener('input', validateAccount);
  username.form.addEventListener('submit', (event) => {
    validateAccount();
    if (!username.form.reportValidity()) event.preventDefault();
  });
}
