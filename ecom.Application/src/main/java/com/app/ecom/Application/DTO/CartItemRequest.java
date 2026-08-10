package com.app.ecom.Application.DTO;

import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
public class CartItemRequest {
    private Long productId;
    private Integer quantity;
    private Long ProductId;
    private Integer Quantity;

    public Long getProductId() {
        return productId != null ? productId : ProductId;
    }

    public Integer getQuantity() {
        return quantity != null ? quantity : Quantity;
    }
}
