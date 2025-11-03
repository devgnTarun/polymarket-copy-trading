export enum OperationType {
  Call = 0,
  DelegateCall = 1,
}

export interface SafeTransaction {
  to: string;
  value: string; // stringified BigNumber
  data: string; // calldata hex
  operation: OperationType;
}
