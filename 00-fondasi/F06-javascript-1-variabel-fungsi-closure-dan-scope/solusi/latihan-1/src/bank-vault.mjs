// File: src/bank-vault.mjs
export function createBankVault(initialBalance = 0) {
  if (!Number.isFinite(initialBalance) || initialBalance < 0) {
    throw new RangeError('Saldo awal tidak valid.');
  }

  let balance = initialBalance;
  const history = [];

  return {
    deposit(amount) {
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new RangeError('Nominal setoran harus positif.');
      }
      balance += amount;
      history.push({ type: 'DEPOSIT', amount, balanceAfter: balance });
      return balance;
    },
    withdraw(amount) {
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new RangeError('Nominal penarikan harus positif.');
      }
      if (amount > balance) {
        throw new Error('Saldo tidak mencukupi.');
      }
      balance -= amount;
      history.push({ type: 'WITHDRAW', amount, balanceAfter: balance });
      return balance;
    },
    getBalance() {
      return balance;
    },
    getHistory() {
      return history.map((item) => ({ ...item }));
    },
  };
}
