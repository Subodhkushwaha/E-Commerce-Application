package com.app.ecom.Application.Service;

import com.app.ecom.Application.DTO.ProductResponse;
import com.app.ecom.Application.DTO.productRequest;
import com.app.ecom.Application.Modal.Product;
import com.app.ecom.Application.Repository.ProductRepository;
import lombok.AllArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@AllArgsConstructor
public class ProductService {
    private final ProductRepository productRepository;

    public List<ProductResponse> getAllProduct() {
        return productRepository.findByActiveTrue().stream()
                .map(this::mapToProductResponse)
                .collect(Collectors.toList());
    }

    public List<String> getAllCategories() {
        return productRepository.findAllActiveCategories();
    }

    public List<ProductResponse> getProductsByCategory(String category) {
        if (category == null || category.trim().isEmpty() || "All".equalsIgnoreCase(category.trim())) {
            return getAllProduct();
        }
        return productRepository.findByActiveTrueAndCategoryIgnoreCase(category.trim()).stream()
                .map(this::mapToProductResponse)
                .collect(Collectors.toList());
    }

    public ProductResponse createProduct(productRequest productRequest) {
        Product product = new Product();
        updateProductFromRequest(product, productRequest);
        Product savedProduct = productRepository.save(product);
        return mapToProductResponse(savedProduct);
    }

    private ProductResponse mapToProductResponse(Product savedProduct) {
        if (savedProduct == null) return null;
        ProductResponse response = new ProductResponse();
        response.setId(savedProduct.getId());
        response.setName(savedProduct.getName() != null ? savedProduct.getName() : "");
        response.setActive(savedProduct.isActive());
        response.setCategory(savedProduct.getCategory() != null ? savedProduct.getCategory() : "General");
        response.setDescription(savedProduct.getDescription() != null ? savedProduct.getDescription() : "");
        response.setImageUrl(savedProduct.getImageUrl() != null ? savedProduct.getImageUrl() : "");
        response.setPrice(savedProduct.getPrice() != null ? savedProduct.getPrice() : BigDecimal.ZERO);
        response.setStockQuantity(savedProduct.getStockQuantity() != null ? savedProduct.getStockQuantity() : 0);
        response.setStock(savedProduct.getStockQuantity() != null ? savedProduct.getStockQuantity() : 0);
        return response;
    }

    private void updateProductFromRequest(Product product, productRequest req) {
        if (req == null) return;
        product.setName(req.getName() != null ? req.getName() : "");
        product.setCategory(req.getCategory() != null ? req.getCategory() : "General");
        product.setDescription(req.getDescription() != null ? req.getDescription() : "");
        product.setImageUrl(req.getImageUrl() != null ? req.getImageUrl() : "");
        product.setPrice(req.getPrice() != null ? req.getPrice() : BigDecimal.ZERO);
        product.setStockQuantity(req.getStockQuantity() != null ? req.getStockQuantity() : 0);
        product.setActive(true);
    }

    public Optional<ProductResponse> updatedProduct(Long id, productRequest productRequest) {
        if (id == null) return Optional.empty();
        return productRepository.findById(id)
                .map(existingProduct -> {
                    updateProductFromRequest(existingProduct, productRequest);
                    Product savedProduct = productRepository.save(existingProduct);
                    return mapToProductResponse(savedProduct);
                });
    }

    public boolean deleteProduct(Long id) {
        if (id == null) return false;
        return productRepository.findById(id)
                .map(product -> {
                    product.setActive(false);
                    productRepository.save(product);
                    return true;
                }).orElse(false);
    }

    public List<ProductResponse> searchProduct(String keyWord) {
        if (keyWord == null || keyWord.trim().isEmpty()) {
            return getAllProduct();
        }
        return productRepository.searchProject(keyWord.trim()).stream()
                .map(this::mapToProductResponse)
                .collect(Collectors.toList());
    }

    public Optional<ProductResponse> getProductById(Long id) {
        if (id == null) return Optional.empty();
        return productRepository.findById(id)
                .map(this::mapToProductResponse);
    }
}
