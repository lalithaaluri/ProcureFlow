namespace ProcureFlow.Api.Contracts;

public record DeliveryItemSummary(
    int ItemId,
    string Description,
    decimal QuantityOrdered,
    decimal QuantityReceived,
    decimal QuantityRemaining);

public record DeliverySummary(
    int PurchaseOrderId,
    string DeliveryStatus,
    List<DeliveryItemSummary> Items);