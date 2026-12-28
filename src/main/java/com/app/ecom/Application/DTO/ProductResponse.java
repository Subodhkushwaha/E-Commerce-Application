package com.app.ecom.Application.DTO;

import lombok.Data;

import java.math.BigDecimal;
@Data
public class ProductResponse {
    private Long id;
    private String name;
    private String description;
    private BigDecimal price;
    private Integer stockQuantity;
    private Integer stock;
    private String category;
    private boolean active;
    private String  imageUrl;
}
