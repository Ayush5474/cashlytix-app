import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { lastTopUpSource } from "@/domain/accountInsights";
import { todayISO, isValidISO } from "@/domain/dates";
import { accountBalance } from "@/domain/ledger";
import {
  formatINR,
  formatTypedAmount,
  parseAmountToPaise,
  pressKey,
  type PadKey,
} from "@/domain/money";
import { useStore } from "@/store/useStore";
import {
  Button,
  Chip,
  Field,
  Label,
  Sheet,
  T,
  Wrap,
  closeSheet,
} from "@/ui/components";
import { haptic } from "@/ui/motion";
import { NumberPad } from "@/ui/NumberPad";
import { showToast } from "@/ui/toast";
import { useTheme } from "@/ui/theme";

/** Move money from another account into a wallet. Saved as a transfer, so it never counts as spending. */
export default function TopUp() {
  const { walletId } = useLocalSearchParams<{ walletId?: string }>();
  const t = useTheme();
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const addTransaction = useStore((s) => s.addTransaction);

  const wallet = accounts.find((a) => a.id === walletId);
  const sources = accounts.filter((a) => a.id !== walletId);
  const remembered = walletId
    ? lastTopUpSource(transactions, walletId)
    : undefined;
  const [from, setFrom] = useState<string>(
    sources.length === 1
      ? sources[0].id
      : sources.some((a) => a.id === remembered)
        ? (remembered as string)
        : "",
  );
  const [amountText, setAmountText] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!wallet) {
    return (
      <Sheet title="Top up" onClose={closeSheet}>
        <T>Account not found.</T>
      </Sheet>
    );
  }

  const amount = parseAmountToPaise(amountText);
  const source = sources.find((a) => a.id === from);
  const sourceBalance = source ? accountBalance(source, transactions) : 0;
  const tooMuch =
    !!source && source.type !== "credit_card" && amount > sourceBalance;

  const save = () => {
    if (!source) return setError("Choose where the money comes from.");
    if (amount <= 0) return setError("Enter an amount greater than zero.");
    if (!isValidISO(date)) return setError("Enter the date as YYYY-MM-DD.");
    const err = addTransaction({
      type: "transfer",
      amount,
      accountId: source.id,
      toAccountId: wallet.id,
      date,
      description: note.trim() || undefined,
    });
    if (err) return setError(err);
    haptic("success");
    closeSheet();
    showToast(`${formatINR(amount)} added to ${wallet.name}`);
  };

  return (
    <Sheet
      title={`Top up ${wallet.name}`}
      onClose={closeSheet}
      footer={<Button testID="save-topup" label="Top up" onPress={save} />}
    >
      <View style={{ alignItems: "center", gap: 2 }}>
        <T
          size={40}
          weight="800"
          style={{ letterSpacing: -1 }}
          testID="topup-amount"
        >
          ₹{formatTypedAmount(amountText)}
        </T>
        <T size={13} color={t.muted}>
          {wallet.name} balance:{" "}
          {formatINR(accountBalance(wallet, transactions))}
        </T>
      </View>

      {sources.length === 0 ? (
        <T color={t.muted}>
          Add another account first. A top-up moves money from one account into
          this wallet.
        </T>
      ) : (
        <View style={{ gap: 8 }}>
          <Label>From</Label>
          <Wrap>
            {sources.map((a) => (
              <Chip
                key={a.id}
                testID={`topup-from-${a.name}`}
                label={`${a.name} · ${formatINR(accountBalance(a, transactions))}`}
                selected={from === a.id}
                onPress={() => {
                  setFrom(a.id);
                  setError(null);
                }}
              />
            ))}
          </Wrap>
          {tooMuch && (
            <T size={13} weight="600" color={t.warn} testID="topup-warning">
              {source?.name} has only {formatINR(sourceBalance)}. You can still
              save this.
            </T>
          )}
        </View>
      )}

      <NumberPad
        onKey={(k: PadKey) => {
          setAmountText((cur) => pressKey(cur, k));
          setError(null);
        }}
      />
      <Field
        testID="topup-date"
        label="Date"
        value={date}
        onChangeText={setDate}
        placeholder="YYYY-MM-DD"
      />
      <Field
        testID="topup-note"
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="e.g. Monthly wallet refill"
      />
      {error && (
        <T color={t.expense} weight="600">
          {error}
        </T>
      )}
    </Sheet>
  );
}
