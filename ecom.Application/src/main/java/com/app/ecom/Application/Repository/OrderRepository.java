package com.app.ecom.Application.Repository;

import com.app.ecom.Application.Modal.Order;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<Order,Long> {
}
