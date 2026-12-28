package com.app.ecom.Application.Repository;

import com.app.ecom.Application.DTO.ProductResponse;
import com.app.ecom.Application.Modal.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProductRepository extends JpaRepository<Product,Long> {
    List<Product> findByActiveTrue();

    List<Product> findByActiveTrueAndCategoryIgnoreCase(String category);

    @Query("SELECT DISTINCT p.category FROM Product p WHERE p.active = true AND p.category IS NOT NULL AND TRIM(p.category) <> '' ORDER BY p.category ASC")
    List<String> findAllActiveCategories();

    @Query("SELECT p FROM Product p WHERE p.active = true AND (LOWER(p.name) LIKE LOWER(CONCAT('%', :keyWord, '%')) OR LOWER(p.category) LIKE LOWER(CONCAT('%', :keyWord, '%')))")
    List<Product> searchProject(@Param("keyWord") String keyWord);
}
