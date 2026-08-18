const baseUrl = 'http://localhost:3000';

async function main() {
  const unique = Date.now();
  const fullName = `Verification User ${unique}`;
  const username = `verifyuser${unique}`;
  const phone = `0803123${String(unique).slice(-5)}`;
  const email = `verify${unique}@example.com`;
  const password = 'PassWord1';

  const registerResponse = await fetch(`${baseUrl}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      username,
      phoneNumber: phone,
      emailAddress: email,
      dateOfBirth: '1998-05-10',
      password,
    }),
  });

  const registerBody = await registerResponse.json();
  console.log('REGISTER', registerResponse.status, JSON.stringify(registerBody));

  const loginResponse = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: fullName,
      password,
    }),
  });

  const loginBody = await loginResponse.json();
  console.log('LOGIN', loginResponse.status, JSON.stringify(loginBody));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
