package com.app.ecom.Application.DTO;

import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@NoArgsConstructor
public class productRequest {
    private String name;
    private String description;
    private BigDecimal price;
    private Integer stockQuantity;
    private Integer stock;
    private String category;
    private String imageUrl;

    public Integer getStockQuantity() {
        return stockQuantity != null ? stockQuantity : stock;
    }
}
